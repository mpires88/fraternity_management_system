-- Phase 20.4: an audience can be chosen by status, and people who come into
-- an audience during the term get the requirement by themselves.
--
-- Rules (PLAN.md Phase 20.4):
--   * Only requirements of the group's ACTIVE term are touched. Earlier terms
--     are history: nothing here ever adds to or changes them.
--   * Only adds. Nobody loses a requirement automatically.
--   * A requirement whose date has already passed is not handed to someone
--     who arrives afterwards.
--   * "Chosen people" (custom) lists are never changed automatically.

-- 1. Status as an audience ---------------------------------------------------

ALTER TABLE requirements ADD COLUMN IF NOT EXISTS audience_status_ids uuid[];
ALTER TABLE requirements DROP CONSTRAINT IF EXISTS requirements_assign_to_check;
ALTER TABLE requirements ADD CONSTRAINT requirements_assign_to_check
  CHECK (assign_to IN ('all_active', 'role_types', 'statuses', 'positions', 'subgroups', 'custom'));

ALTER TABLE requirement_programs ADD COLUMN IF NOT EXISTS audience_status_ids uuid[];
ALTER TABLE requirement_programs DROP CONSTRAINT IF EXISTS requirement_programs_assign_to_check;
ALTER TABLE requirement_programs ADD CONSTRAINT requirement_programs_assign_to_check
  CHECK (assign_to IN ('all_active', 'role_types', 'statuses', 'positions', 'subgroups'));

-- 2. Who a requirement is for, right now ---------------------------------------
-- Mirrors expandAudience() in lib/utils/requirements.ts. Keep the two in step.

CREATE OR REPLACE FUNCTION requirement_audience_person_ids(p_requirement_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT x.person_id
  FROM requirements r
  CROSS JOIN LATERAL (
    SELECT gm.person_id
    FROM group_memberships gm
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = r.group_id
      AND gm.ended_at IS NULL
      AND (
        (r.assign_to = 'all_active' AND sd.slug <> 'expelled')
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

-- 3. Hand out what is missing ---------------------------------------------------
-- For one person (p_person_id) or the whole group (NULL). Returns how many
-- assignments were added.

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

-- 4. The moments someone can come into an audience ------------------------------
-- Handing out requirements must never stop the change that caused it (joining
-- the group, getting an office, being added to a committee), so a failure
-- here is logged and swallowed. "Update members" on the manage screen is the
-- manual way to catch up.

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

DROP TRIGGER IF EXISTS group_memberships_sync_requirements ON group_memberships;
CREATE TRIGGER group_memberships_sync_requirements
  AFTER INSERT OR UPDATE OF status_id, role_type_id, ended_at ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION sync_requirements_on_audience_change();

DROP TRIGGER IF EXISTS position_assignments_sync_requirements ON position_assignments;
CREATE TRIGGER position_assignments_sync_requirements
  AFTER INSERT ON position_assignments
  FOR EACH ROW EXECUTE FUNCTION sync_requirements_on_audience_change();

DROP TRIGGER IF EXISTS subgroup_members_sync_requirements ON subgroup_members;
CREATE TRIGGER subgroup_members_sync_requirements
  AFTER INSERT OR UPDATE OF left_at ON subgroup_members
  FOR EACH ROW EXECUTE FUNCTION sync_requirements_on_audience_change();

DROP TRIGGER IF EXISTS terms_sync_requirements ON terms;
CREATE TRIGGER terms_sync_requirements
  AFTER UPDATE OF status ON terms
  FOR EACH ROW
  WHEN (NEW.status = 'active' AND OLD.status IS DISTINCT FROM 'active')
  EXECUTE FUNCTION sync_requirements_on_audience_change();
