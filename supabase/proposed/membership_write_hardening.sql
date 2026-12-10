-- Membership write hardening. APPROVED by the user 2026-12-10. Proven only in
-- test/rls-local; becomes a migration when a dev database exists.
--
-- Hole (confirmed 2026-12-10 against the schema dump): the group_memberships
-- insert/update policies admit ANY member of the group. A plain member can
-- give themselves the full-access role, change anyone's status (including
-- expelling an officer), or add people. Phase 18 keys oversight on "admin of
-- the overseeing group", so this must land with or before it.
--
-- After: only full-access admins of the group write memberships. Recruitment
-- conversion and provisioning are unaffected (service role / SECURITY DEFINER).

DROP POLICY IF EXISTS org_memberships_insert ON group_memberships;
DROP POLICY IF EXISTS org_memberships_update ON group_memberships;

CREATE POLICY group_memberships_insert ON group_memberships FOR INSERT
WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

CREATE POLICY group_memberships_update ON group_memberships FOR UPDATE
USING (group_id IN (SELECT get_my_admin_group_ids()))
WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

-- Identity columns are frozen, and a membership can only use its own group's
-- role types / statuses (or a platform-wide status).
CREATE OR REPLACE FUNCTION guard_group_membership_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.group_id IS DISTINCT FROM OLD.group_id OR NEW.person_id IS DISTINCT FROM OLD.person_id
  ) THEN
    RAISE EXCEPTION 'A membership cannot be moved to another group or person'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.role_type_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM role_types WHERE id = NEW.role_type_id AND group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That role does not belong to this group' USING ERRCODE = '42501';
  END IF;
  IF NEW.status_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM status_definitions
    WHERE id = NEW.status_id AND (group_id IS NULL OR group_id = NEW.group_id)
  ) THEN
    RAISE EXCEPTION 'That status does not belong to this group' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS group_memberships_guard ON group_memberships;
CREATE TRIGGER group_memberships_guard
  BEFORE INSERT OR UPDATE ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION guard_group_membership_write();
