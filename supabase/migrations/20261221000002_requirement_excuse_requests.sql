-- Phase 20.2 — Excuses.
-- User decisions 2026-12-21 (docs/PLAN.md, Phase 20, decision 3):
--   * An admin or the chair (not other committee members) can excuse a
--     person from one requirement and MUST record a reason.
--   * Members can ask for an excuse: the member writes a reason; the chair
--     and admins grant or decline it.
-- The stored status value stays 'waived' (screens say "Excused"); the reason
-- lives in requirement_assignments.note and who excused in verified_by, as
-- before.
-- Not a user decision, follows the 20.1 safeguard: a chair cannot decide
-- their own request (another chair or an admin does). Admins stay
-- unrestricted.

CREATE TABLE requirement_excuse_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES requirement_assignments(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES persons(id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 1000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'granted', 'declined', 'withdrawn')),
  decided_by uuid REFERENCES persons(id),
  decided_at timestamptz,
  decision_note text CHECK (decision_note IS NULL OR length(decision_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One open request per assignment; after a decline the member may ask again.
CREATE UNIQUE INDEX requirement_excuse_requests_one_pending
  ON requirement_excuse_requests (assignment_id) WHERE status = 'pending';
CREATE INDEX requirement_excuse_requests_assignment_idx
  ON requirement_excuse_requests (assignment_id);

ALTER TABLE requirement_excuse_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON requirement_excuse_requests TO authenticated;
GRANT ALL ON requirement_excuse_requests TO service_role;

-- ── Helpers ────────────────────────────────────────────────────────────────

-- Assignments I may excuse: any in a group I administer, and other people's
-- on requirements I chair.
CREATE OR REPLACE FUNCTION get_my_excusable_assignment_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ra.id
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE r.group_id IN (SELECT get_my_admin_group_ids())
  UNION
  SELECT ra.id
  FROM requirement_assignments ra
  WHERE ra.requirement_id IN (SELECT get_my_chaired_requirement_ids())
    AND ra.person_id IS DISTINCT FROM (SELECT get_my_person_id())
$$;

-- The chair(s) of one requirement (for notifications). Only answers for a
-- requirement in a group the caller belongs to.
CREATE OR REPLACE FUNCTION get_requirement_chair_person_ids(p_requirement_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH req AS (
    SELECT r.id FROM requirements r
    WHERE r.id = p_requirement_id
      AND (auth.uid() IS NULL OR r.group_id IN (SELECT get_my_group_ids()))
  ),
  chair_positions AS (
    SELECT rm.position_id FROM requirement_managers rm JOIN req ON req.id = rm.requirement_id
    WHERE rm.position_id IS NOT NULL
    UNION
    SELECT s.head_position_id FROM requirement_managers rm
    JOIN req ON req.id = rm.requirement_id
    JOIN subgroups s ON s.id = rm.subgroup_id
    WHERE s.head_position_id IS NOT NULL
  )
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE pa.position_id IN (SELECT position_id FROM chair_positions)
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
$$;

REVOKE ALL ON FUNCTION get_my_excusable_assignment_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_requirement_chair_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_excusable_assignment_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_requirement_chair_person_ids(uuid) TO authenticated, service_role;

-- ── Policies: the member sees their own requests; admins and the chair see
--    the ones they can decide. Other committee members do not see reasons.
CREATE POLICY requirement_excuse_requests_select ON requirement_excuse_requests FOR SELECT
USING (
  requested_by = (SELECT get_my_person_id())
  OR assignment_id IN (SELECT get_my_excusable_assignment_ids())
);

CREATE POLICY requirement_excuse_requests_insert ON requirement_excuse_requests FOR INSERT
WITH CHECK (
  requested_by = (SELECT get_my_person_id())
  AND assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    WHERE ra.person_id = (SELECT get_my_person_id())
  )
);

CREATE POLICY requirement_excuse_requests_update ON requirement_excuse_requests FOR UPDATE
USING (
  requested_by = (SELECT get_my_person_id())
  OR assignment_id IN (SELECT get_my_excusable_assignment_ids())
)
WITH CHECK (
  requested_by = (SELECT get_my_person_id())
  OR assignment_id IN (SELECT get_my_excusable_assignment_ids())
);

-- No DELETE policy: requests are kept as the record of what was asked.

CREATE OR REPLACE FUNCTION guard_requirement_excuse_request_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status text;
  v_active boolean;
  v_me uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- service role / cron / migrations
  END IF;
  v_me := (SELECT get_my_person_id());

  SELECT ra.status, r.is_active INTO v_status, v_active
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = NEW.assignment_id;

  IF TG_OP = 'INSERT' THEN
    IF v_status IN ('complete', 'waived') OR v_active IS NOT TRUE THEN
      RAISE EXCEPTION 'This requirement is already finished or closed'
        USING ERRCODE = '42501';
    END IF;
    NEW.status := 'pending';
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
    NEW.decision_note := NULL;
    NEW.created_at := now();
    RETURN NEW;
  END IF;

  IF NEW.assignment_id IS DISTINCT FROM OLD.assignment_id
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A request to be excused cannot be rewritten' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'This request has already been answered' USING ERRCODE = '42501';
  END IF;

  -- Closed by close_excuse_requests_on_finish (below) because the assignment
  -- was finished another way. Only reachable from inside that trigger.
  IF pg_trigger_depth() > 1 AND NEW.status = 'withdrawn' THEN
    RETURN NEW;
  END IF;

  -- The member takes their own request back.
  IF NEW.status = 'withdrawn' AND OLD.requested_by = v_me THEN
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
    NEW.decision_note := NULL;
    RETURN NEW;
  END IF;

  -- An admin or the chair answers it.
  IF OLD.assignment_id IN (SELECT get_my_excusable_assignment_ids())
     AND NEW.status IN ('granted', 'declined') THEN
    IF NEW.status = 'granted' AND v_status IN ('complete', 'waived') THEN
      RAISE EXCEPTION 'This requirement is already finished for them' USING ERRCODE = '42501';
    END IF;
    NEW.decided_by := v_me;
    NEW.decided_at := now();
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only an admin or the chair can answer a request to be excused'
    USING ERRCODE = '42501';
END $$;

CREATE TRIGGER requirement_excuse_requests_guard
  BEFORE INSERT OR UPDATE ON requirement_excuse_requests
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_excuse_request_write();

-- Granting a request excuses the assignment in the same transaction, with
-- the member's reason and the person who granted it.
CREATE OR REPLACE FUNCTION apply_granted_excuse_request()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE requirement_assignments
  SET status = 'waived',
      note = NEW.reason,
      verified_by = NEW.decided_by,
      completed_at = now()
  WHERE id = NEW.assignment_id
    AND status NOT IN ('complete', 'waived');
  RETURN NULL;
END $$;

CREATE TRIGGER requirement_excuse_requests_apply
  AFTER UPDATE ON requirement_excuse_requests
  FOR EACH ROW
  WHEN (NEW.status = 'granted' AND OLD.status IS DISTINCT FROM 'granted')
  EXECUTE FUNCTION apply_granted_excuse_request();

-- When an assignment is finished some other way, an open request on it is
-- closed so it stops showing as waiting.
CREATE OR REPLACE FUNCTION close_excuse_requests_on_finish()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE requirement_excuse_requests
  SET status = 'withdrawn'
  WHERE assignment_id = NEW.id AND status = 'pending';
  RETURN NULL;
END $$;

-- ── An excuse always carries a reason, admins included. Same function as
--    20261221000001 with the reason check added at the top.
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

  IF NEW.status = 'waived' AND OLD.status IS DISTINCT FROM 'waived'
     AND length(btrim(coalesce(NEW.note, ''))) < 3 THEN
    RAISE EXCEPTION 'An excuse needs a reason' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM requirements WHERE id = OLD.requirement_id;
  IF v_req.group_id IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  -- Someone who runs it, acting on another person's assignment: officer
  -- work is allowed; excusing is for the chair.
  IF OLD.id IN (SELECT get_my_run_assignment_ids()) THEN
    IF NEW.status = 'waived' AND OLD.status IS DISTINCT FROM 'waived'
       AND OLD.requirement_id NOT IN (SELECT get_my_chaired_requirement_ids()) THEN
      RAISE EXCEPTION 'Only an admin or the chair can excuse someone'
        USING ERRCODE = '42501';
    END IF;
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

CREATE TRIGGER requirement_assignments_close_excuse_requests
  AFTER UPDATE ON requirement_assignments
  FOR EACH ROW
  WHEN (NEW.status IN ('complete', 'waived') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION close_excuse_requests_on_finish();
