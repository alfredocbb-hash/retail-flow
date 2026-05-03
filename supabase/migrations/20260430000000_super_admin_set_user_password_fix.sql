-- Idempotent fix if an older revision of 20260429223000_* was applied without OWNER
-- or with a too-narrow search_path (crypt/gen_salt not found or permission denied on auth.users).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.super_admin_set_user_password(_user_id uuid, _new_password text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = extensions, public, auth
AS $$
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _new_password IS NULL OR length(_new_password) < 8 THEN
    RAISE EXCEPTION 'password_too_short';
  END IF;

  UPDATE auth.users
  SET
    encrypted_password = crypt(_new_password, gen_salt('bf', 10)),
    updated_at = now()
  WHERE id = _user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user_not_found';
  END IF;
END;
$$;

ALTER FUNCTION public.super_admin_set_user_password(uuid, text) OWNER TO supabase_auth_admin;

REVOKE ALL ON FUNCTION public.super_admin_set_user_password(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_set_user_password(uuid, text) TO authenticated;
