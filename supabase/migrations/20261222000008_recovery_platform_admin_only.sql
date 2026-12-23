-- Phase 24.4b: recovery links are for platform admins only (user decision
-- 2026-12-23, "for now"). A recovery link takes over a sign-in that
-- someone already uses, so a chapter's own admins may not make one.
--
--   * issue_recovery_link: platform admins only.
--   * get_member_login_states and issue_member_invite also answer a
--     platform admin, who browses groups without being an admin of them.

CREATE OR REPLACE FUNCTION issue_recovery_link(p_group_id uuid, p_person_id uuid, p_email text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_token uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can make a recovery link' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Your account needs a profile of its own before it can make a recovery link' USING ERRCODE = 'P0001';
  END IF;
  IF v_me = p_person_id THEN
    RAISE EXCEPTION 'You cannot make a recovery link for yourself. Change your sign-in email in My settings.'
      USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM group_memberships gm
                 WHERE gm.group_id = p_group_id AND gm.person_id = p_person_id AND gm.ended_at IS NULL) THEN
    RAISE EXCEPTION 'That person is not a current member of this group' USING ERRCODE = 'P0001';
  END IF;
  IF person_login_state(p_person_id) <> 'signed_in' THEN
    RAISE EXCEPTION 'This person has never signed in. Send them an invite link instead.' USING ERRCODE = 'P0001';
  END IF;
  IF v_email IS NULL OR length(v_email) > 254
     OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Enter the email they use now' USING ERRCODE = 'P0001';
  END IF;

  UPDATE claim_tokens SET expires_at = now()
  WHERE person_id = p_person_id AND claimed_at IS NULL AND expires_at > now();

  INSERT INTO claim_tokens (person_id, email, group_id, created_by, kind, expires_at)
  VALUES (p_person_id, v_email, p_group_id, v_me, 'recovery', now() + interval '3 days')
  RETURNING token INTO v_token;
  RETURN v_token;
END $$;

CREATE OR REPLACE FUNCTION get_member_login_states(p_group_id uuid)
RETURNS TABLE (person_id uuid, state text, invite_expires_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) AND NOT is_platform_admin() THEN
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
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) AND NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only group admins can invite members' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Your account needs a profile of its own before it can invite members' USING ERRCODE = 'P0001';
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
