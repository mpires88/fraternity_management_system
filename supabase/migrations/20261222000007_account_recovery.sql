-- Phase 24.4: a member who has signed in before but can no longer get into
-- the email on their account (so "Forgot your password?" goes nowhere).
--
-- A group admin makes a recovery link for them: single use, good for three
-- days, addressed to the email the member uses now. Opening it and typing
-- that email lets them set that email and a new password on their own
-- account. It is the same kind of link as an invite (claim_tokens), marked
-- as a recovery so the app knows it may reset a login that has been used.
--
-- An admin cannot make one for themselves, and the app tells the member
-- and the group's other admins each time one is made.

ALTER TABLE claim_tokens
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'invite'
  CHECK (kind IN ('invite', 'recovery'));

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
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can make a recovery link' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Only group admins can make a recovery link' USING ERRCODE = '42501';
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
REVOKE ALL ON FUNCTION issue_recovery_link(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION issue_recovery_link(uuid, uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION issue_recovery_link(uuid, uuid, text) TO authenticated;
