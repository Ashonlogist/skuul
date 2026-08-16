CREATE TABLE IF NOT EXISTS public.app_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_config (key, value) VALUES
  ('admin.username', 'ashonlogist'),
  ('admin.password_hash', '982afc2fb734aef2eea91b0f54a5bbf4f41d4042db3c9fc433dd2b36efe9ca7c'),
  ('livekit.url', 'wss://skuul-1ahymsph.livekit.cloud'),
  ('livekit.api_key', 'API4F6BWZ2Gh3of'),
  ('livekit.api_secret', ''),
  ('asr.provider', 'mock')
ON CONFLICT (key) DO NOTHING;
