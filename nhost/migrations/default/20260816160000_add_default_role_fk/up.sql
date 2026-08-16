ALTER TABLE public.users
  ADD CONSTRAINT users_default_role_fkey
  FOREIGN KEY (default_role) REFERENCES auth.roles(name)
  ON DELETE RESTRICT;
