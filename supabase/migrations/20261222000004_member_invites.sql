-- Phase 24.1: inviting members whose profile already exists.
-- A profile can sit in the roster with nobody able to sign in to it:
--   * no login at all (added by hand, link lost or expired), or
--   * a login the roster import made that nobody has ever used (its
--     password was never given out).
-- Chapter admins could not see which profiles those were, and could not
-- make a new invite link for one ("already a member").
--
-- 1. get_member_login_states: for a group's admins, each member's sign-in
--    state and whether an invite link is open.
-- 2. issue_member_invite: a new invite link for a member who has never
--    signed in. Earlier unused links for that person stop working.

CREATE OR REPLACE FUNCTION person_login_state(p_person_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
           WHEN p.auth_user_id IS NULL THEN 'none'
           WHEN u.last_sign_in_at IS NULL THEN 'never'
           ELSE 'signed_in'
         END
  FROM persons p
  LEFT JOIN auth.users u ON u.id = p.auth_user_id
  WHERE p.id = p_person_id
$$;
REVOKE ALL ON FUNCTION person_login_state(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION person_login_state(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION person_login_state(uuid) TO service_role;

CREATE OR REPLACE FUNCTION get_member_login_states(p_group_id uuid)
RETURNS TABLE (person_id uuid, state text, invite_expires_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT DISTINCT ON (gm.person_id)
         gm.person_id,
         person_login_state(gm.person_id),
         (SELECT max(ct.expires_at) FROM claim_tokens ct
           WHERE ct.person_id = gm.person_id AND ct.claimed_at IS NULL AND ct.expires_at > now())
  FROM group_memberships gm
  WHERE gm.group_id = p_group_id;
END $$;
REVOKE ALL ON FUNCTION get_member_login_states(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_member_login_states(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION get_member_login_states(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION issue_member_invite(p_group_id uuid, p_person_id uuid, p_email text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_school text;
  v_token uuid;
BEGIN
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can invite members' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Only group admins can invite members' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM group_memberships gm
                 WHERE gm.group_id = p_group_id AND gm.person_id = p_person_id) THEN
    RAISE EXCEPTION 'That person is not in this group' USING ERRCODE = 'P0001';
  END IF;
  IF person_login_state(p_person_id) = 'signed_in' THEN
    RAISE EXCEPTION 'This person has already signed in. They can use "Forgot your password?" on the sign-in page.'
      USING ERRCODE = 'P0001';
  END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 254 OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') THEN
    RAISE EXCEPTION 'That does not look like an email address' USING ERRCODE = 'P0001';
  END IF;
  SELECT school_email INTO v_school FROM persons WHERE id = p_person_id;

  -- One open link per person: earlier unused ones stop working now.
  UPDATE claim_tokens SET expires_at = now()
  WHERE person_id = p_person_id AND claimed_at IS NULL AND expires_at > now();

  INSERT INTO claim_tokens (person_id, email, group_id, created_by)
  VALUES (p_person_id, coalesce(v_email, lower(v_school)), p_group_id, v_me)
  RETURNING token INTO v_token;
  RETURN v_token;
END $$;
REVOKE ALL ON FUNCTION issue_member_invite(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION issue_member_invite(uuid, uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION issue_member_invite(uuid, uuid, text) TO authenticated;
