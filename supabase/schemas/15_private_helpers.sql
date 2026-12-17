-- Private collaboration helper functions depending on public.wedding_collaborators

CREATE OR REPLACE FUNCTION private.is_wedding_member(p_wedding_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc
    WHERE wc.wedding_id = p_wedding_id
      AND wc.user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.is_wedding_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_wedding_member(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_wedding_owner(p_wedding_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc
    WHERE wc.wedding_id = p_wedding_id
      AND wc.user_id = (SELECT auth.uid())
      AND wc.role = 'owner'
  );
$$;

REVOKE ALL ON FUNCTION private.is_wedding_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_wedding_owner(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.shares_wedding_with(p_other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.wedding_collaborators wc1
    JOIN public.wedding_collaborators wc2
      ON wc1.wedding_id = wc2.wedding_id
    WHERE wc1.user_id = (SELECT auth.uid())
      AND wc2.user_id = p_other_user_id
  );
$$;

REVOKE ALL ON FUNCTION private.shares_wedding_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.shares_wedding_with(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.wedding_role(p_wedding_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT wc.role
  FROM public.wedding_collaborators wc
  WHERE wc.wedding_id = p_wedding_id
    AND wc.user_id = (SELECT auth.uid())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION private.wedding_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.wedding_role(uuid) TO authenticated, service_role;

-- SECURITY INVOKER so current_user reflects the calling role inside BEFORE UPDATE triggers.
CREATE OR REPLACE FUNCTION private.is_privileged_actor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR private.is_saas_admin();
$$;

REVOKE ALL ON FUNCTION private.is_privileged_actor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_privileged_actor() TO authenticated, service_role;
