-- Phase 20.1 — "Run by": positions and committees that run a requirement.
-- User decisions 2026-12-21 (docs/PLAN.md, Phase 20):
--   * A requirement is run by one or more positions and/or subgroups. Anyone
--     who currently holds one of the positions, or is a member of one of the
--     subgroups, sees everyone's progress and can act on it (approve, mark
--     complete, record payments). All of them are equals.
--   * Only admins and the CHAIR can edit the requirement or excuse (waive)
--     someone. Chair = a holder of a position it is run by, or of the head
--     position of a subgroup it is run by.
--   * Only admins create and archive requirements, and choose who runs them.
--   * A requirement with nobody named behaves exactly as before.
-- Not a user decision, a safeguard added here: someone who runs a
-- requirement cannot do the officer's part on THEIR OWN assignment (approve
-- their own hours, record their own dues). Admins keep the unrestricted
-- access they already had.

CREATE TABLE requirement_managers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requirement_id uuid NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
  position_id uuid REFERENCES positions(id) ON DELETE CASCADE,
  subgroup_id uuid REFERENCES subgroups(id) ON DELETE CASCADE,
  created_by uuid REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT requirement_managers_one_target CHECK (num_nonnulls(position_id, subgroup_id) = 1)
);

CREATE UNIQUE INDEX requirement_managers_position_key
  ON requirement_managers (requirement_id, position_id) WHERE position_id IS NOT NULL;
CREATE UNIQUE INDEX requirement_managers_subgroup_key
  ON requirement_managers (requirement_id, subgroup_id) WHERE subgroup_id IS NOT NULL;
CREATE INDEX requirement_managers_position_idx ON requirement_managers (position_id);
CREATE INDEX requirement_managers_subgroup_idx ON requirement_managers (subgroup_id);

ALTER TABLE requirement_managers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON requirement_managers TO authenticated;
GRANT ALL ON requirement_managers TO service_role;

-- The position or subgroup must belong to the requirement's own group, so a
-- requirement can never be handed to another group's officers.
CREATE OR REPLACE FUNCTION guard_requirement_manager_group()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req_group uuid;
  v_target_group uuid;
BEGIN
  SELECT group_id INTO v_req_group FROM requirements WHERE id = NEW.requirement_id;
  IF NEW.position_id IS NOT NULL THEN
    SELECT group_id INTO v_target_group FROM positions WHERE id = NEW.position_id;
  ELSE
    SELECT group_id INTO v_target_group FROM subgroups WHERE id = NEW.subgroup_id;
  END IF;
  IF v_req_group IS NULL OR v_target_group IS DISTINCT FROM v_req_group THEN
    RAISE EXCEPTION 'A requirement can only be run by a position or subgroup of its own group'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER requirement_managers_group_guard
  BEFORE INSERT OR UPDATE ON requirement_managers
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_manager_group();

-- ── Helpers (SECURITY DEFINER: policies must not query membership tables) ──

-- Subgroups I am a current member of, in groups I am still active in.
CREATE OR REPLACE FUNCTION get_my_subgroup_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sm.subgroup_id
  FROM subgroup_members sm
  JOIN subgroups s ON s.id = sm.subgroup_id
  WHERE sm.person_id = (SELECT get_my_person_id())
    AND sm.left_at IS NULL
    AND s.group_id IN (SELECT get_my_group_ids())
$$;

-- Requirements I may edit and excuse people from: I hold a position it is
-- run by, or the head position of a subgroup it is run by.
CREATE OR REPLACE FUNCTION get_my_chaired_requirement_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rm.requirement_id
  FROM requirement_managers rm
  WHERE rm.position_id IN (SELECT get_my_position_ids())
  UNION
  SELECT rm.requirement_id
  FROM requirement_managers rm
  JOIN subgroups s ON s.id = rm.subgroup_id
  WHERE s.head_position_id IN (SELECT get_my_position_ids())
$$;

-- Requirements I run: the ones I chair, plus those run by a subgroup I am in.
CREATE OR REPLACE FUNCTION get_my_run_requirement_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT get_my_chaired_requirement_ids()
  UNION
  SELECT rm.requirement_id
  FROM requirement_managers rm
  WHERE rm.subgroup_id IN (SELECT get_my_subgroup_ids())
$$;

-- Other people's assignments on requirements I run. My own are left out on
-- purpose: nobody does the officer's part on their own assignment.
CREATE OR REPLACE FUNCTION get_my_run_assignment_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ra.id
  FROM requirement_assignments ra
  WHERE ra.requirement_id IN (SELECT get_my_run_requirement_ids())
    AND ra.person_id IS DISTINCT FROM (SELECT get_my_person_id())
$$;

-- Everyone who runs one requirement (for notifications). Only answers for a
-- requirement in a group the caller belongs to.
CREATE OR REPLACE FUNCTION get_requirement_runner_person_ids(p_requirement_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH req AS (
    SELECT r.id, r.group_id FROM requirements r
    WHERE r.id = p_requirement_id
      AND (auth.uid() IS NULL OR r.group_id IN (SELECT get_my_group_ids()))
  ),
  run_positions AS (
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
  WHERE pa.position_id IN (SELECT position_id FROM run_positions)
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
  UNION
  SELECT sm.person_id
  FROM requirement_managers rm
  JOIN req ON req.id = rm.requirement_id
  JOIN subgroup_members sm ON sm.subgroup_id = rm.subgroup_id
  WHERE sm.left_at IS NULL
$$;

REVOKE ALL ON FUNCTION get_my_subgroup_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_my_chaired_requirement_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_my_run_requirement_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_my_run_assignment_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_requirement_runner_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_subgroup_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_my_chaired_requirement_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_my_run_requirement_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_my_run_assignment_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_requirement_runner_person_ids(uuid) TO authenticated, service_role;

-- ── requirement_managers: everyone in the group can see who runs what;
--    only admins choose. No UPDATE policy: rows are added and removed.
CREATE POLICY requirement_managers_select ON requirement_managers FOR SELECT
USING (requirement_id IN (
  SELECT id FROM requirements WHERE group_id IN (SELECT get_my_group_ids())
));
CREATE POLICY requirement_managers_insert ON requirement_managers FOR INSERT
WITH CHECK (requirement_id IN (
  SELECT id FROM requirements WHERE group_id IN (SELECT get_my_admin_group_ids())
));
CREATE POLICY requirement_managers_delete ON requirement_managers FOR DELETE
USING (requirement_id IN (
  SELECT id FROM requirements WHERE group_id IN (SELECT get_my_admin_group_ids())
));

-- ── requirements: the chair may edit. Explicit WITH CHECK; identity columns
--    are frozen in the trigger below.
DROP POLICY IF EXISTS requirements_update ON requirements;
CREATE POLICY requirements_update ON requirements FOR UPDATE
USING (
  group_id IN (SELECT get_my_admin_group_ids())
  OR id IN (SELECT get_my_chaired_requirement_ids())
)
WITH CHECK (
  group_id IN (SELECT get_my_admin_group_ids())
  OR id IN (SELECT get_my_chaired_requirement_ids())
);

CREATE OR REPLACE FUNCTION guard_requirement_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- service role / cron / migrations
  END IF;

  IF NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A requirement cannot be moved to another group or creator'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.group_id IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  -- From here on the caller is the chair, not an admin.
  IF NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.term_id IS DISTINCT FROM OLD.term_id THEN
    RAISE EXCEPTION 'Only an admin can archive a requirement or change its kind or term'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirements_guard ON requirements;
CREATE TRIGGER requirements_guard
  BEFORE UPDATE ON requirements
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_write();

-- ── requirement_assignments: the people who run it see and act on everyone
--    else's row.
DROP POLICY IF EXISTS requirement_assignments_select ON requirement_assignments;
CREATE POLICY requirement_assignments_select ON requirement_assignments FOR SELECT
USING (
  person_id = (SELECT get_my_person_id())
  OR requirement_id IN (
    SELECT id FROM requirements WHERE group_id IN (SELECT get_my_admin_group_ids())
  )
  OR requirement_id IN (SELECT get_my_run_requirement_ids())
);

DROP POLICY IF EXISTS requirement_assignments_update ON requirement_assignments;
CREATE POLICY requirement_assignments_update ON requirement_assignments FOR UPDATE
USING (
  person_id = (SELECT get_my_person_id())
  OR requirement_id IN (
    SELECT id FROM requirements WHERE group_id IN (SELECT get_my_admin_group_ids())
  )
  OR id IN (SELECT get_my_run_assignment_ids())
)
WITH CHECK (
  person_id = (SELECT get_my_person_id())
  OR requirement_id IN (
    SELECT id FROM requirements WHERE group_id IN (SELECT get_my_admin_group_ids())
  )
  OR id IN (SELECT get_my_run_assignment_ids())
);

-- Same rules as 20261212000002, plus the "runs it" branch.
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

-- ── requirement_progress_entries: the people who run it record, approve and
--    decline entries on other people's assignments.
DROP POLICY IF EXISTS requirement_progress_entries_insert ON requirement_progress_entries;
CREATE POLICY requirement_progress_entries_insert ON requirement_progress_entries FOR INSERT
WITH CHECK (
  assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    WHERE ra.person_id = (SELECT get_my_person_id())
  )
  OR assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    WHERE r.group_id IN (SELECT get_my_admin_group_ids())
  )
  OR assignment_id IN (SELECT get_my_run_assignment_ids())
);

DROP POLICY IF EXISTS requirement_progress_entries_update ON requirement_progress_entries;
CREATE POLICY requirement_progress_entries_update ON requirement_progress_entries FOR UPDATE
USING (
  assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    WHERE r.group_id IN (SELECT get_my_admin_group_ids())
  )
  OR assignment_id IN (SELECT get_my_run_assignment_ids())
)
WITH CHECK (
  assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    WHERE r.group_id IN (SELECT get_my_admin_group_ids())
  )
  OR assignment_id IN (SELECT get_my_run_assignment_ids())
);

DROP POLICY IF EXISTS requirement_progress_entries_delete ON requirement_progress_entries;
CREATE POLICY requirement_progress_entries_delete ON requirement_progress_entries FOR DELETE
USING (
  assignment_id IN (
    SELECT ra.id FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    WHERE r.group_id IN (SELECT get_my_admin_group_ids())
  )
  OR assignment_id IN (SELECT get_my_run_assignment_ids())
);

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

  IF v_group IN (SELECT get_my_admin_group_ids())
     OR NEW.assignment_id IN (SELECT get_my_run_assignment_ids()) THEN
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
