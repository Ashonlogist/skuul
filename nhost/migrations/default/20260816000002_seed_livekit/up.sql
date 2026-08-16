INSERT INTO public.app_config (key, value) VALUES
  ('livekit.api_key', 'APIDhmqqUnT4JBp'),
  ('livekit.api_secret', 'qlkmY1G4y00gWprvvC5NKtRfqbaYADBQ2XoxDkk7h6b'),
  ('livekit.url', 'wss://skuul-1ahymsph.livekit.cloud')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
