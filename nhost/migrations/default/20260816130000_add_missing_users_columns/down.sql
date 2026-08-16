ALTER TABLE public.users DROP COLUMN IF EXISTS phone_number;
ALTER TABLE public.users DROP COLUMN IF EXISTS phone_number_verified;
ALTER TABLE public.users DROP COLUMN IF EXISTS active_mfa_type;
