-- First ensure the 'user' role exists in auth.roles
INSERT INTO auth.roles (role) VALUES ('user') ON CONFLICT DO NOTHING;

-- Now add the FK constraint
ALTER TABLE public.users
  ADD CONSTRAINT users_default_role_fkey
  FOREIGN KEY (default_role) REFERENCES auth.roles(role)
  ON DELETE RESTRICT;
