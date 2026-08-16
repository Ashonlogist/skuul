ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number_verified boolean DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS active_mfa_type text;
