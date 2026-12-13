-- Admins may edit their members' profile rows. APPROVED by the user
-- 2026-12-10 ("yes admins can edit"). Proven only in test/rls-local.
--
-- Before: persons_update was own-row only, so an officer's edit to a member's
-- name or phone matched 0 rows and the form still reported success.
-- After: a full-access admin of a group the person currently belongs to can
-- update the row (same rule as person_sensitive_details). The link between a
-- person and their login is never editable by an end user.

DROP POLICY IF EXISTS persons_update ON persons;
CREATE POLICY persons_update ON persons FOR UPDATE
USING (id = (SELECT get_my_person_id()) OR can_admin_view_person(id))
WITH CHECK (id = (SELECT get_my_person_id()) OR can_admin_view_person(id));

CREATE OR REPLACE FUNCTION guard_person_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
  ) THEN
    RAISE EXCEPTION 'A person''s login link cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS persons_guard ON persons;
CREATE TRIGGER persons_guard
  BEFORE UPDATE ON persons
  FOR EACH ROW EXECUTE FUNCTION guard_person_write();
