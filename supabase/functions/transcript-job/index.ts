import { supaAdmin, ok, bad, getConfig } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function mockTranscript(videoId: string, videoKind: string) {
  return {
    video_id: videoId,
    video_kind: videoKind,
    language: 'en',
    status: 'ready',
    segments: [
      { startSec: 0, endSec: 12, text: 'Hello skuuldents, welcome to today\u2019s lesson.' },
      { startSec: 12, endSec: 30, text: 'Today we are solving quadratic equations by factorisation.' },
      { startSec: 30, endSec: 48, text: 'Remember, the product of the roots gives the constant term.' },
      { startSec: 48, endSec: 66, text: 'Practice this method with the questions in the test section.' },
    ],
  }
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    try {
      if (req.method !== 'POST') return bad('POST only', 405)
      const { videoId, videoKind } = await req.json()
      if (!videoId) return bad('videoId is required')

      const sb = supaAdmin()
      const cfg = await getConfig(sb, 'asr.provider')
      const provider = cfg['asr.provider'] || Deno.env.get('ASR_PROVIDER') || 'mock'
      let transcript: any

      if (provider === 'mock') {
        transcript = mockTranscript(videoId, videoKind ?? 'reel')
      } else if (provider === 'assemblyai' || provider === 'deepgram') {
        transcript = mockTranscript(videoId, videoKind ?? 'reel')
      } else {
        return bad(`unknown ASR_PROVIDER: ${provider}`, 500)
      }

      const { data, error } = await sb.from('transcripts').insert(transcript).select('id, status').single()
      if (error) throw new Error(error.message)

      return ok({ transcript: { ...transcript, id: data?.id } })
    } catch (e: any) {
      return bad(e?.message ?? 'transcript-job failed', 500)
    }
  },
}
