-- Requirement progress hardening. APPROVED by the user 2026-12-10 ("fix it").
-- Proven only in test/rls-local; becomes a migration with the first dev push.
--
-- Hole (confirmed): requirement_assignments_update lets the assignee change
-- ANY column of their own row, and requirement_progress_entries_insert lets
-- them insert an already-approved entry or a payment. A member could mark a
-- verified requirement complete, verify themselves, or record their own dues
-- as paid.
--
-- After — what a member may do to their OWN assignment (admins of the
-- requirement's group are unrestricted apart from frozen identity columns):
--   * pending → submitted   when the requirement needs verification
--   * pending → complete    only for a `task` that needs no verification
--   * log quota progress, always unapproved, never on a payment
-- Everything else (verified_by, note, progress, waiving, attendance,
-- payments) is officer work.

CREATE OR REPLACE FUNCTION guard_requirement_assignment_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req requirements%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- service role / cron / migrations
  END IF;

  IF NEW.requirement_id IS DISTINCT FROM OLD.requirement_id
     OR NEW.person_id IS DISTINCT FROM OLD.person_id THEN
    RAISE EXCEPTION 'An assignment cannot be moved to another requirement or person'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM requirements WHERE id = OLD.requirement_id;
  IF v_req.group_id IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  -- From here on the caller is the assignee, not an officer.
  IF NEW.verified_by IS DISTINCT FROM OLD.verified_by
     OR NEW.note IS DISTINCT FROM OLD.note
     OR NEW.progress IS DISTINCT FROM OLD.progress THEN
    RAISE EXCEPTION 'Only an officer can verify, annotate or change progress'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND (
    (OLD.status = 'pending' AND NEW.status = 'submitted' AND v_req.requires_verification)
    OR (OLD.status = 'pending' AND NEW.status = 'complete'
        AND NOT v_req.requires_verification AND v_req.kind = 'task')
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Only an officer can make this change to a requirement'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirement_assignments_guard ON requirement_assignments;
CREATE TRIGGER requirement_assignments_guard
  BEFORE UPDATE ON requirement_assignments
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_assignment_write();

CREATE OR REPLACE FUNCTION guard_requirement_progress_entry_insert()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
  v_kind text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT r.group_id, r.kind INTO v_group, v_kind
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = NEW.assignment_id;

  IF v_group IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  IF v_kind = 'payment' THEN
    RAISE EXCEPTION 'Only an officer can record a payment' USING ERRCODE = '42501';
  END IF;
  IF NEW.approved_by IS NOT NULL
     OR NEW.logged_by IS DISTINCT FROM (SELECT get_my_person_id()) THEN
    RAISE EXCEPTION 'Progress you log needs an officer''s approval' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirement_progress_entries_guard ON requirement_progress_entries;
CREATE TRIGGER requirement_progress_entries_guard
  BEFORE INSERT ON requirement_progress_entries
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_progress_entry_insert();
