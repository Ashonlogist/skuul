// ---------------------------------------------------------------------------
// Speech-to-text for platform-wide transcripts (lessons, live recordings,
// reels). Pluggable: mock (simulated) by default; swap via VITE_TRANSCRIPT_PROVIDER.
// Transcripts power accessibility, low-bandwidth reading, and search.
// ---------------------------------------------------------------------------

import type { Transcript, TranscriptRequest, TranscriptSegment } from '../providers/types'

export interface TranscriptProvider {
  readonly name: string
  transcribe(input: TranscriptRequest): Promise<{ ok: boolean; transcript?: Transcript; error?: string }>
  searchSegments(segments: TranscriptSegment[], query: string): TranscriptSegment[]
}

export function getTranscriptProvider(): TranscriptProvider {
  const provider = (import.meta.env.VITE_TRANSCRIPT_PROVIDER as string | undefined) ?? 'mock'
  switch (provider) {
    case 'assemblyai':
      return new AssemblyAIProvider()
    case 'deepgram':
      return new DeepgramProvider()
    default:
      return new MockTranscriptProvider()
  }
}

class MockTranscriptProvider implements TranscriptProvider {
  readonly name = 'mock'
  async transcribe(input: TranscriptRequest): Promise<{ ok: boolean; transcript?: Transcript; error?: string }> {
    // Simulate a transcript job completing after a delay. The local provider
    // seeds a couple of these so search/accessibility is demonstrable.
    return {
      ok: true,
      transcript: {
        id: `transcript_${Date.now().toString(36)}`,
        videoId: input.videoId,
        videoKind: input.videoKind,
        language: 'en',
        status: 'ready',
        createdAt: new Date().toISOString(),
        segments: [
          { startSec: 0, endSec: 12, text: 'Hello skuuldents, welcome to today\u2019s lesson.' },
          { startSec: 12, endSec: 30, text: 'Today we are solving quadratic equations by factorisation.' },
          { startSec: 30, endSec: 48, text: 'Remember, the product of the roots gives the constant term.' },
          { startSec: 48, endSec: 66, text: 'Practice this method with the questions in the test section.' },
        ],
      },
    }
  }
  searchSegments(segments: TranscriptSegment[], query: string) {
    const q = query.toLowerCase()
    return segments.filter((s) => s.text.toLowerCase().includes(q))
  }
}

class AssemblyAIProvider implements TranscriptProvider {
  readonly name = 'assemblyai'
  async transcribe(input: TranscriptRequest) {
    const apiKey = import.meta.env.VITE_ASR_API_KEY as string | undefined
    if (!apiKey) return { ok: false, error: 'VITE_ASR_API_KEY not set' }
    // In production the audio URL upload + transcription poll lives in the
    // Nhost function nhost/functions/transcript-job; this is the client-side
    // trigger of the same job.
    return { ok: false, error: 'AssemblyAI transcriptions run server-side via nhost/functions/transcript-job' }
  }
  searchSegments(segments: TranscriptSegment[], query: string) {
    const q = query.toLowerCase()
    return segments.filter((s) => s.text.toLowerCase().includes(q))
  }
}

class DeepgramProvider implements TranscriptProvider {
  readonly name = 'deepgram'
  async transcribe(input: TranscriptRequest) {
    return { ok: false, error: 'Deepgram transcriptions run server-side via nhost/functions/transcript-job' }
  }
  searchSegments(segments: TranscriptSegment[], query: string) {
    const q = query.toLowerCase()
    return segments.filter((s) => s.text.toLowerCase().includes(q))
  }
}
