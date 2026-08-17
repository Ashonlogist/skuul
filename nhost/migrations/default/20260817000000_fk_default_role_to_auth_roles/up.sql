-- Ensure auth.roles has the 'user' row (default role for all users)
INSERT INTO auth.roles (role) VALUES ('user') ON CONFLICT (role) DO NOTHING;

-- Add FK from public.users.default_role → auth.roles.role (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_default_role_fkey'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_default_role_fkey
      FOREIGN KEY (default_role) REFERENCES auth.roles(role)
      ON UPDATE CASCADE ON DELETE RESTRICT;
  END IF;
END $$;
