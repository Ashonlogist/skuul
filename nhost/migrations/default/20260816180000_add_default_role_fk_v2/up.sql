INSERT INTO auth.roles (role) ON CONFLICT DO NOTHING;
UPDATE public.users SET default_role = 'user' WHERE default_role IS NULL;
ALTER TABLE public.users
  ADD CONSTRAINT users_default_role_fkey
  FOREIGN KEY (default_role) REFERENCES auth.roles(role)
  ON DELETE RESTRICT;
