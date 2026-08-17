-- Returns a row-type with a single `role` column so the Nhost SDK can
-- query "defaultRole { role }" without tracking auth.roles.

CREATE OR REPLACE FUNCTION public.user_default_role(u public.users)
RETURNS TABLE(role text)
LANGUAGE sql STABLE
AS $$
  SELECT u.default_role;
$$;
