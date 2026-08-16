ALTER TABLE public.users ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_anonymous boolean DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS default_role text DEFAULT 'user';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS roles jsonb DEFAULT '["user"]'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number_verified boolean DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS active_mfa_type text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS disabled boolean DEFAULT false;
