CREATE TABLE public.user_otps (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  otp text NOT NULL,
  purpose text NOT NULL DEFAULT 'verify_email',
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used boolean DEFAULT false
);

CREATE INDEX idx_user_otps_user_id ON public.user_otps(user_id);
CREATE INDEX idx_user_otps_otp ON public.user_otps(otp);

ALTER TABLE public.user_otps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage OTPs"
  ON public.user_otps
  FOR ALL
  USING (true)
  WITH CHECK (true);
