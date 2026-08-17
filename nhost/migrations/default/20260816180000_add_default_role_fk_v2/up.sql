DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_default_role_fkey'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_default_role_fkey
      FOREIGN KEY (default_role) REFERENCES auth.roles(role)
      ON DELETE RESTRICT;
  END IF;
END $$;
