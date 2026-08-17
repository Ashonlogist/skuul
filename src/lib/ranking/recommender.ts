// ---------------------------------------------------------------------------
// Skuul feed recommendation engine (v1: weighted-scoring, no ML).
//
// This is intentionally isolated so it can later be replaced by a learned /
// ML-based ranking model without touching the rest of the app. It combines:
//   1. Content-based fit — subject/education-level match to the viewer.
//   2. Engagement quality — recency-weighted likes, watch-time/completion,
//      shares, comments and follows (completion is weighted heavily so the
//      feed rewards actual learning, not pure entertainment).
//   3. Follow-graph boost — content from creators the viewer follows ranks
//      higher.
// All signals come from the `engagement_events` table (the log), so the
// scoring can be re-tuned later without re-instrumenting the app.
// ---------------------------------------------------------------------------

import type { EducationLevel, EngagementEvent, Follow, Reel, User } from '../types'
import { monthKey } from '../utils'

export interface FeedCandidate extends Reel {
  creator?: Pick<User, 'id' | 'displayName' | 'avatarUrl'>
  followed: boolean
  score: number
}

export interface RecommenderInput {
  viewer: Pick<User, 'id' | 'educationLevel' | 'program' | 'schoolId'>
  reels: Reel[]
  creators: Map<string, Pick<User, 'id' | 'displayName' | 'avatarUrl'>>
  engagementEvents: EngagementEvent[]
  follows: Follow[]
  now?: Date
}

export interface RankWeights {
  contentFit: number
  engagement: number
  followBoost: number
  freshness: number
}

export const DEFAULT_WEIGHTS: RankWeights = {
  contentFit: 0.3,
  engagement: 0.4,
  followBoost: 0.2,
  freshness: 0.1,
}

function recencyDecay(timestamp: string, now: Date): number {
  const hours = (now.getTime() - new Date(timestamp).getTime()) / 3600000
  // Half-life of ~120h for engagement signals.
  return Math.pow(0.5, hours / 120)
}

function engagementScore(reelId: string, events: EngagementEvent[], now: Date): number {
  const relevant = events.filter((e) => e.targetId === reelId && e.targetType === 'reel')
  let score = 0
  for (const e of relevant) {
    const decay = recencyDecay(e.createdAt, now)
    switch (e.eventType) {
      case 'watch':
        score += e.weight * decay * 1
        break
      case 'completion':
        // Completion is the single strongest "this actually taught me" signal.
        score += e.weight * decay * 4
        break
      case 'like':
        score += e.weight * decay * 1.2
        break
      case 'comment':
        score += e.weight * decay * 2
        break
      case 'share':
        score += e.weight * decay * 3
        break
      case 'rewatch':
        score += e.weight * decay * 2.5
        break
    }
  }
  return score
}

function contentFit(reel: Reel, viewer: RecommenderInput['viewer']): number {
  let score = 0
  if (reel.educationLevel === viewer.educationLevel) score += 1
  else score += 0.3
  if (viewer.program && reel.subject.toLowerCase().includes(viewer.program.toLowerCase())) score += 1.5
  const subjectTokens = reel.subject.toLowerCase().split(/\s+/)
  const viewerSchoolTokens = (viewer.schoolId ?? '').toLowerCase().split(/[\s_-]+/)
  if (viewerSchoolTokens.some((t) => subjectTokens.includes(t))) score += 0.5
  return score
}

export function rankFeed(input: RecommenderInput, weights: RankWeights = DEFAULT_WEIGHTS, limit = 20): FeedCandidate[] {
  const now = input.now ?? new Date()
  const followedIds = new Set(input.follows.filter((f) => f.followingKind === 'creator').map((f) => f.followingId))

  const candidates: FeedCandidate[] = input.reels.map((reel) => {
    const creator = input.creators.get(reel.userId)
    const followed = followedIds.has(reel.userId)
    const engagement = engagementScore(reel.id, input.engagementEvents, now)
    const fit = contentFit(reel, input.viewer)
    const ageHours = (now.getTime() - new Date(reel.createdAt).getTime()) / 3600000
    const freshness = Math.pow(0.5, ageHours / 168) // 7-day freshness half-life
    const engagementMax = 100

    let score =
      weights.contentFit * (fit / 2) +
      weights.engagement * Math.min(engagement / engagementMax, 1) +
      weights.freshness * freshness
    if (followed) score += weights.followBoost * 1

    return { ...reel, creator, followed, score }
  })

  return candidates.sort((a, b) => b.score - a.score).slice(0, limit)
}

// ---- Creator scoring (creator fund / payout pool) --------------------------
// Computes a periodic (monthly) score per teacher from platform-wide signals,
// and a share of a subscription-funded pool. This runs server-side as a
// scheduled Nhost function (see nhost/functions/creator-scoring) — kept here
// as the single source of truth for the math so UI preview matches the server.

export interface CreatorSignalTotals {
  userId: string
  views: number
  watchMinutes: number
  likes: number
  shares: number
  enrollments: number
  completionRate: number
}

export interface CreatorScoringInput {
  creators: string[]
  events: EngagementEvent[]
  enrollmentsByCreator: Record<string, number> // creatorId -> enrollment count across their classrooms
  lessonsByCreator: Record<string, string[]>
  liveSessionsByCreator: Record<string, string[]>
  weights: {
    views: number
    watchMinutes: number
    likes: number
    shares: number
    enrollments: number
    completionRate: number
  }
}

export function computeCreatorSignals(input: CreatorScoringInput): Map<string, CreatorSignalTotals> {
  const totals = new Map<string, CreatorSignalTotals>()
  for (const id of input.creators) {
    totals.set(id, { userId: id, views: 0, watchMinutes: 0, likes: 0, shares: 0, enrollments: 0, completionRate: 0 })
  }

  for (const e of input.events) {
    const t = totals.get(e.userId)
    if (!t) continue
    // Map an engagement event to its content owner via targetId is done by the
    // caller (they pass pre-grouped events). Here we treat e.userId as the
    // content owner for simplicity in the local provider.
    if (e.targetType === 'reel' || e.targetType === 'lesson' || e.targetType === 'live') {
      switch (e.eventType) {
        case 'watch':
          t.views += 1
          t.watchMinutes += e.weight
          break
        case 'completion':
          t.views += 1
          t.completionRate += e.weight
          break
        case 'like':
          t.likes += 1
          break
        case 'share':
          t.shares += 1
          break
      }
    }
  }

  for (const creatorId of input.creators) {
    const t = totals.get(creatorId)!
    const lessons = input.lessonsByCreator[creatorId] ?? []
    const lives = input.liveSessionsByCreator[creatorId] ?? []
    for (const lessonId of lessons) {
      for (const e of input.events) {
        if (e.targetId === lessonId && e.eventType === 'completion') t.completionRate += e.weight
      }
    }
    for (const liveId of lives) {
      for (const e of input.events) {
        if (e.targetId === liveId && e.eventType === 'watch') {
          t.views += 1
          t.watchMinutes += e.weight
        }
      }
    }
    t.enrollments = input.enrollmentsByCreator[creatorId] ?? 0
    t.completionRate = Math.min(t.completionRate, 1)
  }

  return totals
}

export function computeCreatorScore(signals: CreatorSignalTotals, weights: CreatorScoringInput['weights']): number {
  return (
    signals.views * weights.views +
    signals.watchMinutes * weights.watchMinutes +
    signals.likes * weights.likes +
    signals.shares * weights.shares +
    signals.enrollments * weights.enrollments +
    signals.completionRate * weights.completionRate
  )
}

// Allocate a pool of money proportional to creator scores.
export function allocatePool(scores: Map<string, number>, poolCedis: number): Map<string, number> {
  const total = Array.from(scores.values()).reduce((a, b) => a + b, 0)
  const allocations = new Map<string, number>()
  if (total <= 0) return allocations
  for (const [creatorId, score] of scores) {
    allocations.set(creatorId, (score / total) * poolCedis)
  }
  return allocations
}

export function isSamePeriod(iso: string, period: string): boolean {
  return monthKey(iso) === period
}
