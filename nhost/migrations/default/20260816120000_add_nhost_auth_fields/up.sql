-- Add all columns the Nhost auth SDK expects on public.users

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_anonymous boolean DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS default_role text DEFAULT 'user';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS roles jsonb DEFAULT '["user"]'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number_verified boolean DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS active_mfa_type text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS disabled boolean DEFAULT false;

-- Sync from auth.users — wrapped in DO block to ignore missing columns
DO $$
BEGIN
  UPDATE public.users u
  SET
    locale = COALESCE((SELECT au.locale FROM auth.users au WHERE au.id = u.id), 'en'),
    is_anonymous = COALESCE((SELECT au.is_anonymous FROM auth.users au WHERE au.id = u.id), false),
    default_role = COALESCE((SELECT au.default_role FROM auth.users au WHERE au.id = u.id), 'user'),
    phone_number = (SELECT au.phone_number FROM auth.users au WHERE au.id = u.id),
    phone_number_verified = COALESCE((SELECT au.phone_number_verified FROM auth.users au WHERE au.id = u.id), false),
    active_mfa_type = (SELECT au.active_mfa_type FROM auth.users au WHERE au.id = u.id);
EXCEPTION WHEN OTHERS THEN
  -- auth.users may not have all columns; defaults are already set above
  NULL;
END $$;
