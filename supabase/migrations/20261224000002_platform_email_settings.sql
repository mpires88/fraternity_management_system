-- Phase 25.2: platform email settings, and invites sent by email.
--
-- Email is not set up yet, so every kind of email the site could send
-- for invites is a switch the platform admin turns on, off by default:
--
--   platform_settings.email_options
--     invite_emails    admins may email invite links
--     declined_emails  a declined request to join gets a short neutral note
--
-- The app sends only when the switch is on AND the email service is
-- connected; otherwise the buttons do not appear and nothing is tried.
--
-- claim_tokens.emailed_at records that a link was emailed, so the roster
-- can say so. get_member_login_states returns it (a new column, so the
-- function is dropped and made again).

ALTER TABLE platform_settings
  ADD COLUMN IF NOT EXISTS email_options jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE claim_tokens ADD COLUMN IF NOT EXISTS emailed_at timestamptz;

DROP FUNCTION IF EXISTS get_member_login_states(uuid);
CREATE FUNCTION get_member_login_states(p_group_id uuid)
RETURNS TABLE (person_id uuid, state text, invite_expires_at timestamptz, invite_emailed_at timestamptz)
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
           WHERE ct.person_id = gm.person_id AND ct.claimed_at IS NULL AND ct.expires_at > now()),
         (SELECT max(ct.emailed_at) FROM claim_tokens ct
           WHERE ct.person_id = gm.person_id AND ct.claimed_at IS NULL AND ct.expires_at > now())
  FROM group_memberships gm
  WHERE gm.group_id = p_group_id;
END $$;
REVOKE ALL ON FUNCTION get_member_login_states(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_member_login_states(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION get_member_login_states(uuid) TO authenticated;
