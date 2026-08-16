ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email_verified boolean DEFAULT false;

-- Sync email_verified from auth.users for existing users
UPDATE public.users u
SET email_verified = COALESCE(
  (SELECT au.email_verified FROM auth.users au WHERE au.id = u.id),
  false
);
