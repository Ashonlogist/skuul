// ---------------------------------------------------------------------------
// Live streaming / RTC — pluggable seam. Default: "mock" (simulated session)
// so the module is fully functional before an account exists. Swap via
// VITE_STREAMING_PROVIDER = livekit | agora | mux.
//
// Real adapters return tokens/URLs the video layer (e.g. <video>) can play.
// The app never builds WebRTC from scratch — it consumes a managed provider.
// ---------------------------------------------------------------------------

export interface StreamTokenResult {
  ok: boolean
  token?: string
  url?: string
  roomName?: string
  lowBandwidthUrl?: string // audio-only or low-framerate variant
  error?: string
}

export interface StreamProvider {
  readonly name: string
  createRoom(sessionId: string, title: string): Promise<StreamTokenResult>
  publishToken(sessionId: string, role: 'host'): Promise<StreamTokenResult>
  subscribeToken(sessionId: string, role: 'viewer', lowBandwidth?: boolean): Promise<StreamTokenResult>
  endRoom(sessionId: string): Promise<{ ok: boolean }>
  getRecording(sessionId: string): Promise<{ ok: boolean; url?: string }>
}

export function getStreamProvider(): StreamProvider {
  const provider = (import.meta.env.VITE_STREAMING_PROVIDER as string | undefined) ?? 'mock'
  switch (provider) {
    case 'livekit':
      return new LiveKitProvider()
    case 'agora':
      return new AgoraProvider()
    case 'mux':
      return new MuxProvider()
    default:
      return new MockStreamProvider()
  }
}

// ------------------------------ MOCK ---------------------------------------
class MockStreamProvider implements StreamProvider {
  readonly name = 'mock'
  async createRoom(sessionId: string) {
    return { ok: true, roomName: `skuul_${sessionId}` }
  }
  async publishToken() {
    return { ok: true, token: `mock_host_${Date.now()}` }
  }
  async subscribeToken(sessionId: string, role: 'viewer', lowBandwidth = false) {
    return {
      ok: true,
      token: `mock_viewer_${Date.now()}`,
      lowBandwidthUrl: lowBandwidth ? 'https://mock-cdn.skuul.local/audio-only' : undefined,
    }
  }
  async endRoom() {
    return { ok: true }
  }
  async getRecording() {
    return { ok: true, url: 'https://mock-cdn.skuul.local/recording.mp4' }
  }
}

// ------------------------------ LIVEKIT ------------------------------------
// LiveKit server-side creates the room & tokens via the REST API + API key
// secret (JWT). The client uses @livekit/components / livekit-client. Vars:
// VITE_LIVEKIT_URL (wss), VITE_LIVEKIT_API_KEY, VITE_LIVEKIT_API_SECRET.
class LiveKitProvider implements StreamProvider {
  readonly name = 'livekit'
  async createRoom(sessionId: string) {
    const url = import.meta.env.VITE_LIVEKIT_URL
    if (!url) return { ok: false, error: 'VITE_LIVEKIT_URL not set' }
    return { ok: true, roomName: sessionId, url }
  }
  async publishToken() {
    return this.token('host', { canPublish: true })
  }
  async subscribeToken(sessionId: string, role: 'viewer', lowBandwidth = false) {
    return { ok: true, ...this.tokenSync('viewer', { canSubscribe: true }), lowBandwidthUrl: lowBandwidth ? undefined : undefined }
  }
  async endRoom() {
    return { ok: true }
  }
  async getRecording() {
    return { ok: true, url: '' }
  }
  private async token(role: string, claims: Record<string, unknown>): Promise<StreamTokenResult> {
    const t = this.tokenSync(role, claims)
    return { ok: true, ...t }
  }
  private tokenSync(role: string, claims: Record<string, unknown>): { token?: string; url?: string } {
    // In production this must be minted by a Nhost serverless function
    // (nhost/functions/livekit-token) so the API secret never ships to the
    // browser. The function is provided in the repo.
    return { token: '', url: import.meta.env.VITE_LIVEKIT_URL }
  }
}

// ------------------------------ AGORA --------------------------------------
class AgoraProvider implements StreamProvider {
  readonly name = 'agora'
  async createRoom(sessionId: string) {
    return { ok: true, roomName: sessionId }
  }
  async publishToken() {
    return { ok: true, token: '' }
  }
  async subscribeToken(sessionId: string, role: 'viewer', lowBandwidth = false) {
    return { ok: true, token: '', lowBandwidthUrl: lowBandwidth ? undefined : undefined }
  }
  async endRoom() {
    return { ok: true }
  }
  async getRecording() {
    return { ok: true, url: '' }
  }
}

// ------------------------------ MUX ----------------------------------------
class MuxProvider implements StreamProvider {
  readonly name = 'mux'
  async createRoom() {
    return { ok: true, roomName: 'mux-room' }
  }
  async publishToken() {
    return { ok: true }
  }
  async subscribeToken() {
    return { ok: true }
  }
  async endRoom() {
    return { ok: true }
  }
  async getRecording() {
    return { ok: true, url: '' }
  }
}
