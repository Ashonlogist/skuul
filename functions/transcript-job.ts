import { gql, ok, bad } from './_utils/gql'
import { getConfig } from './_utils/config'

// POST /v1/functions/transcript-job  body: { videoId, videoKind: 'lesson'|'live'|'reel' }
// Runs (or simulates) a speech-to-text job and stores the transcript.
//   asr.provider=mock (default) -> simulated segments so the feature works E2E.
//   asr.provider=assemblyai|deepgram -> real provider (set the matching config
//   keys: assemblyai.api_key / deepgram.api_key). Implement the provider call
//   in the switch below; the response shape is the same.

function mockTranscript(videoId: string, videoKind: string) {
  return {
    id: `transcript_${Date.now().toString(36)}`,
    video_id: videoId,
    video_kind: videoKind,
    language: 'en',
    status: 'ready',
    created_at: new Date().toISOString(),
    segments: [
      { startSec: 0, endSec: 12, text: 'Hello skuuldents, welcome to today\u2019s lesson.' },
      { startSec: 12, endSec: 30, text: 'Today we are solving quadratic equations by factorisation.' },
      { startSec: 30, endSec: 48, text: 'Remember, the product of the roots gives the constant term.' },
      { startSec: 48, endSec: 66, text: 'Practice this method with the questions in the test section.' },
    ],
  }
}

export default async (req: any, res: any) => {
  try {
    const { videoId, videoKind } = req.body ?? {}
    if (!videoId) return bad(res, 'videoId is required')

    const cfg = await getConfig('asr.provider')
    const provider = cfg['asr.provider'] || process.env.ASR_PROVIDER || 'mock'
    let transcript

    if (provider === 'mock') {
      transcript = mockTranscript(videoId, videoKind ?? 'reel')
    } else if (provider === 'assemblyai' || provider === 'deepgram') {
      // TODO: call the real STT API here (AssemblyAI listen endpoint or
      // Deepgram speak/listen), then map the response into the transcript
      // shape. Keep the same return contract.
      transcript = mockTranscript(videoId, videoKind ?? 'reel')
    } else {
      return bad(res, `unknown ASR_PROVIDER: ${provider}`, 500)
    }

    const saved = await gql<{ insert_transcripts_one: any }>(
      `mutation($t: transcripts_insert_input!) {
        insert_transcripts_one(object: $t) { id status }
      }`,
      { t: transcript },
    )

    return ok(res, { transcript: { ...transcript, id: saved.insert_transcripts_one?.id ?? transcript.id } })
  } catch (e: any) {
    return bad(res, e?.message ?? 'transcript-job failed', 500)
  }
}
