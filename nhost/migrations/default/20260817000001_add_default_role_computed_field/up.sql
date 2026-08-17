-- Computed field that makes default_role resolve as { role: "..." }
-- so the Nhost SDK query "users { defaultRole { role } }" works
-- without needing to track auth.roles in metadata.

CREATE OR REPLACE FUNCTION public.user_default_role(u public.users)
RETURNS json AS $$
  SELECT json_build_object('role', u.default_role)
$$ LANGUAGE sql STABLE;
