-- Ensure auth.roles has the 'user' row (default role for all users)
INSERT INTO auth.roles (role) VALUES ('user') ON CONFLICT (role) DO NOTHING;

-- Add FK from public.users.default_role → auth.roles.role
ALTER TABLE public.users
  ADD CONSTRAINT users_default_role_fkey
  FOREIGN KEY (default_role) REFERENCES auth.roles(role)
  ON UPDATE CASCADE ON DELETE RESTRICT;
