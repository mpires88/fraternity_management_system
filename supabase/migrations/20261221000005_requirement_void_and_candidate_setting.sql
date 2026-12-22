-- Phase 20.4b (user decisions 2026-12-21):
--   * A chapter setting, `general.candidates_count_as_active`, says whether
--     candidates count as active members and so get the "All active members"
--     requirements. Missing = yes (how it worked before).
--   * Someone who leaves an audience mid-term (drops out, is expelled, leaves
--     the committee or office) keeps their unfinished items exactly as they
--     are, but they are VOID: `voided_at` is set, they stop counting and have
--     no later consequences. Finished items are untouched. Coming back into
--     the audience makes them count again.
-- Still only the group's ACTIVE term is touched.

ALTER TABLE requirement_assignments ADD COLUMN IF NOT EXISTS voided_at timestamptz;

-- 1. Who a requirement is for, now reading the candidate setting -----------------
-- Mirrors expandAudience() in lib/utils/requirements.ts. Keep the two in step.

CREATE OR REPLACE FUNCTION requirement_audience_person_ids(p_requirement_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT x.person_id
  FROM requirements r
  JOIN groups g ON g.id = r.group_id
  CROSS JOIN LATERAL (
    SELECT gm.person_id
    FROM group_memberships gm
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = r.group_id
      AND gm.ended_at IS NULL
      AND (
        (r.assign_to = 'all_active' AND sd.slug <> 'expelled'
            AND (sd.slug <> 'candidate'
                 OR g.settings -> 'general' -> 'candidates_count_as_active'
                    IS DISTINCT FROM 'false'::jsonb))
        OR (r.assign_to = 'role_types' AND sd.slug <> 'expelled'
            AND gm.role_type_id = ANY (coalesce(r.audience_role_type_ids, '{}')))
        OR (r.assign_to = 'statuses'
            AND gm.status_id = ANY (coalesce(r.audience_status_ids, '{}')))
      )
    UNION ALL
    SELECT pa.person_id
    FROM position_assignments pa
    WHERE r.assign_to = 'positions'
      AND pa.group_id = r.group_id
      AND pa.term_id = r.term_id
      AND pa.position_id = ANY (coalesce(r.audience_position_ids, '{}'))
    UNION ALL
    SELECT sm.person_id
    FROM subgroup_members sm
    JOIN subgroups s ON s.id = sm.subgroup_id
    WHERE r.assign_to = 'subgroups'
      AND s.group_id = r.group_id
      AND sm.left_at IS NULL
      AND sm.subgroup_id = ANY (coalesce(r.audience_subgroup_ids, '{}'))
  ) x
  WHERE r.id = p_requirement_id;
$$;

REVOKE ALL ON FUNCTION requirement_audience_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_audience_person_ids(uuid) TO service_role;

-- 2. Hand out what is missing, void what no longer applies ------------------------

CREATE OR REPLACE FUNCTION sync_requirement_assignments(
  p_group_id uuid,
  p_person_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_added integer;
BEGIN
  -- Back in the audience: the unfinished item counts again.
  UPDATE requirement_assignments ra
  SET voided_at = NULL
  FROM requirements r
  JOIN terms t ON t.id = r.term_id AND t.status = 'active'
  WHERE ra.requirement_id = r.id
    AND r.group_id = p_group_id
    AND r.is_active
    AND r.assign_to <> 'custom'
    AND ra.voided_at IS NOT NULL
    AND (p_person_id IS NULL OR ra.person_id = p_person_id)
    AND ra.person_id IN (SELECT requirement_audience_person_ids(r.id));

  -- Out of the audience: an unfinished item stays as it is, but void.
  WITH voided AS (
    UPDATE requirement_assignments ra
    SET voided_at = now()
    FROM requirements r
    JOIN terms t ON t.id = r.term_id AND t.status = 'active'
    WHERE ra.requirement_id = r.id
      AND r.group_id = p_group_id
      AND r.is_active
      AND r.assign_to <> 'custom'
      AND ra.voided_at IS NULL
      AND ra.status IN ('pending', 'submitted')
      AND (p_person_id IS NULL OR ra.person_id = p_person_id)
      AND ra.person_id NOT IN (SELECT requirement_audience_person_ids(r.id))
    RETURNING ra.id
  )
  UPDATE requirement_excuse_requests x
  SET status = 'withdrawn'
  FROM voided
  WHERE x.assignment_id = voided.id AND x.status = 'pending';

  INSERT INTO requirement_assignments (requirement_id, person_id)
  SELECT r.id, a.person_id
  FROM requirements r
  JOIN terms t ON t.id = r.term_id AND t.status = 'active'
  CROSS JOIN LATERAL requirement_audience_person_ids(r.id) AS a(person_id)
  WHERE r.group_id = p_group_id
    AND r.is_active
    AND r.assign_to <> 'custom'
    AND coalesce(r.occurs_at, r.due_at, 'infinity'::timestamptz) >= now()
    AND (p_person_id IS NULL OR a.person_id = p_person_id)
  ON CONFLICT (requirement_id, person_id) DO NOTHING;

  GET DIAGNOSTICS v_added = ROW_COUNT;
  RETURN v_added;
END $$;

REVOKE ALL ON FUNCTION sync_requirement_assignments(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sync_requirement_assignments(uuid, uuid) TO service_role;

-- 3. More moments: losing an office, and the setting itself changing ---------------

CREATE OR REPLACE FUNCTION sync_requirements_on_audience_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id uuid;
  v_person_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'subgroup_members' THEN
    SELECT group_id INTO v_group_id FROM subgroups WHERE id = NEW.subgroup_id;
    v_person_id := NEW.person_id;
  ELSIF TG_TABLE_NAME = 'terms' THEN
    v_group_id := NEW.group_id;
    v_person_id := NULL;  -- the term just started: everyone
  ELSIF TG_TABLE_NAME = 'groups' THEN
    v_group_id := NEW.id;
    v_person_id := NULL;  -- the candidate setting changed: everyone
  ELSIF TG_OP = 'DELETE' THEN
    v_group_id := OLD.group_id;
    v_person_id := OLD.person_id;
  ELSE
    v_group_id := NEW.group_id;
    v_person_id := NEW.person_id;
  END IF;

  BEGIN
    PERFORM sync_requirement_assignments(v_group_id, v_person_id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'sync_requirement_assignments(%, %) failed: %', v_group_id, v_person_id, SQLERRM;
  END;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION sync_requirements_on_audience_change() FROM PUBLIC;

DROP TRIGGER IF EXISTS position_assignments_sync_requirements ON position_assignments;
CREATE TRIGGER position_assignments_sync_requirements
  AFTER INSERT OR DELETE ON position_assignments
  FOR EACH ROW EXECUTE FUNCTION sync_requirements_on_audience_change();

DROP TRIGGER IF EXISTS groups_sync_requirements ON groups;
CREATE TRIGGER groups_sync_requirements
  AFTER UPDATE OF settings ON groups
  FOR EACH ROW
  WHEN (OLD.settings -> 'general' -> 'candidates_count_as_active'
        IS DISTINCT FROM NEW.settings -> 'general' -> 'candidates_count_as_active')
  EXECUTE FUNCTION sync_requirements_on_audience_change();

-- 4. Only the system (or an admin) decides what is void ----------------------------
-- Same function as migration 20261221000002 plus the voided_at check.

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

  -- Void is set and cleared by the audience sync (a nested trigger), never
  -- by hand.
  IF NEW.voided_at IS DISTINCT FROM OLD.voided_at AND pg_trigger_depth() <= 1 THEN
    RAISE EXCEPTION 'Only the system decides whether a requirement still counts'
      USING ERRCODE = '42501';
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
