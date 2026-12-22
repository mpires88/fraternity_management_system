-- Phase 20.3 — Programs.
-- User decision 2026-12-21 (docs/PLAN.md, Phase 20, decision 5):
--   A program is a named set of requirements for a term, with defaults for
--   who it is for and who runs it (a single requirement may differ), a
--   firmness setting (flexible | strict) and an optional "what finishing
--   earns" label. Only admins create, edit and archive programs.
-- "A single requirement may differ" is read as: a requirement with nobody
-- named to run it is run by its program's offices and committees; naming
-- someone on the requirement replaces the program's for that requirement.
-- Firmness is stored and shown here; what Strict locks arrives with the
-- draft → published → locked step (20.5).

CREATE TABLE requirement_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR length(description) <= 2000),
  firmness text NOT NULL DEFAULT 'flexible' CHECK (firmness IN ('flexible', 'strict')),
  earns_label text CHECK (earns_label IS NULL OR length(earns_label) <= 120),
  -- Default "who it is for" offered when a requirement is added to it.
  assign_to text NOT NULL DEFAULT 'all_active'
    CHECK (assign_to IN ('all_active', 'role_types', 'positions', 'subgroups')),
  audience_role_type_ids uuid[],
  audience_position_ids uuid[],
  audience_subgroup_ids uuid[],
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One active program of a given name per group and term.
CREATE UNIQUE INDEX requirement_programs_name_key
  ON requirement_programs (group_id, term_id, lower(btrim(name))) WHERE is_active;
CREATE INDEX requirement_programs_group_term_idx ON requirement_programs (group_id, term_id);

CREATE TABLE requirement_program_managers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES requirement_programs(id) ON DELETE CASCADE,
  position_id uuid REFERENCES positions(id) ON DELETE CASCADE,
  subgroup_id uuid REFERENCES subgroups(id) ON DELETE CASCADE,
  created_by uuid REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT requirement_program_managers_one_target
    CHECK (num_nonnulls(position_id, subgroup_id) = 1)
);

CREATE UNIQUE INDEX requirement_program_managers_position_key
  ON requirement_program_managers (program_id, position_id) WHERE position_id IS NOT NULL;
CREATE UNIQUE INDEX requirement_program_managers_subgroup_key
  ON requirement_program_managers (program_id, subgroup_id) WHERE subgroup_id IS NOT NULL;
CREATE INDEX requirement_program_managers_position_idx
  ON requirement_program_managers (position_id);
CREATE INDEX requirement_program_managers_subgroup_idx
  ON requirement_program_managers (subgroup_id);

ALTER TABLE requirements
  ADD COLUMN program_id uuid REFERENCES requirement_programs(id) ON DELETE SET NULL;
CREATE INDEX requirements_program_idx ON requirements (program_id);

ALTER TABLE requirement_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirement_program_managers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON requirement_programs TO authenticated;
GRANT SELECT, INSERT, DELETE ON requirement_program_managers TO authenticated;
GRANT ALL ON requirement_programs TO service_role;
GRANT ALL ON requirement_program_managers TO service_role;

-- ── Policies: everyone in the group sees programs and who runs them; only
--    admins write. No DELETE on programs: they are archived (is_active).
CREATE POLICY requirement_programs_select ON requirement_programs FOR SELECT
USING (group_id IN (SELECT get_my_group_ids()));
CREATE POLICY requirement_programs_insert ON requirement_programs FOR INSERT
WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));
CREATE POLICY requirement_programs_update ON requirement_programs FOR UPDATE
USING (group_id IN (SELECT get_my_admin_group_ids()))
WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

CREATE POLICY requirement_program_managers_select ON requirement_program_managers FOR SELECT
USING (program_id IN (
  SELECT id FROM requirement_programs WHERE group_id IN (SELECT get_my_group_ids())
));
CREATE POLICY requirement_program_managers_insert ON requirement_program_managers FOR INSERT
WITH CHECK (program_id IN (
  SELECT id FROM requirement_programs WHERE group_id IN (SELECT get_my_admin_group_ids())
));
CREATE POLICY requirement_program_managers_delete ON requirement_program_managers FOR DELETE
USING (program_id IN (
  SELECT id FROM requirement_programs WHERE group_id IN (SELECT get_my_admin_group_ids())
));

-- ── Guards ─────────────────────────────────────────────────────────────────

-- A program never moves to another group or term.
CREATE OR REPLACE FUNCTION guard_requirement_program_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.term_id IS DISTINCT FROM OLD.term_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A program cannot be moved to another group, term or creator'
      USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER requirement_programs_guard
  BEFORE UPDATE ON requirement_programs
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_program_write();

-- The position or subgroup that runs a program must belong to its group.
CREATE OR REPLACE FUNCTION guard_requirement_program_manager_group()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_program_group uuid;
  v_target_group uuid;
BEGIN
  SELECT group_id INTO v_program_group FROM requirement_programs WHERE id = NEW.program_id;
  IF NEW.position_id IS NOT NULL THEN
    SELECT group_id INTO v_target_group FROM positions WHERE id = NEW.position_id;
  ELSE
    SELECT group_id INTO v_target_group FROM subgroups WHERE id = NEW.subgroup_id;
  END IF;
  IF v_program_group IS NULL OR v_target_group IS DISTINCT FROM v_program_group THEN
    RAISE EXCEPTION 'A program can only be run by a position or subgroup of its own group'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER requirement_program_managers_group_guard
  BEFORE INSERT OR UPDATE ON requirement_program_managers
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_program_manager_group();

-- A requirement can only sit in a program of its own group and term.
CREATE OR REPLACE FUNCTION guard_requirement_program_match()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
  v_term uuid;
BEGIN
  IF NEW.program_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT group_id, term_id INTO v_group, v_term
  FROM requirement_programs WHERE id = NEW.program_id;
  IF v_group IS DISTINCT FROM NEW.group_id OR v_term IS DISTINCT FROM NEW.term_id THEN
    RAISE EXCEPTION 'A requirement can only be in a program of its own group and term'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER requirements_program_match
  BEFORE INSERT OR UPDATE OF program_id, group_id, term_id ON requirements
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_program_match();

-- Same as 20261221000001, plus: the chair cannot move a requirement between
-- programs (that would change who runs it).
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
     OR NEW.term_id IS DISTINCT FROM OLD.term_id
     OR NEW.program_id IS DISTINCT FROM OLD.program_id THEN
    RAISE EXCEPTION 'Only an admin can archive a requirement or change its kind, term or program'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

-- ── Who effectively runs each requirement: its own offices and committees,
--    or its program's when it names none. Internal: only the SECURITY
--    DEFINER helpers below read it.
CREATE OR REPLACE FUNCTION requirement_effective_managers()
RETURNS TABLE (requirement_id uuid, position_id uuid, subgroup_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rm.requirement_id, rm.position_id, rm.subgroup_id
  FROM requirement_managers rm
  UNION ALL
  SELECT r.id, pm.position_id, pm.subgroup_id
  FROM requirements r
  JOIN requirement_program_managers pm ON pm.program_id = r.program_id
  WHERE NOT EXISTS (SELECT 1 FROM requirement_managers own WHERE own.requirement_id = r.id)
$$;

REVOKE ALL ON FUNCTION requirement_effective_managers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_effective_managers() TO service_role;

-- The four helpers from 20.1 / 20.2, now reading the effective list.
CREATE OR REPLACE FUNCTION get_my_chaired_requirement_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rm.requirement_id
  FROM requirement_effective_managers() rm
  WHERE rm.position_id IN (SELECT get_my_position_ids())
  UNION
  SELECT rm.requirement_id
  FROM requirement_effective_managers() rm
  JOIN subgroups s ON s.id = rm.subgroup_id
  WHERE s.head_position_id IN (SELECT get_my_position_ids())
$$;

CREATE OR REPLACE FUNCTION get_my_run_requirement_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT get_my_chaired_requirement_ids()
  UNION
  SELECT rm.requirement_id
  FROM requirement_effective_managers() rm
  WHERE rm.subgroup_id IN (SELECT get_my_subgroup_ids())
$$;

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
  mine AS (
    SELECT rm.position_id, rm.subgroup_id
    FROM requirement_effective_managers() rm JOIN req ON req.id = rm.requirement_id
  ),
  run_positions AS (
    SELECT position_id FROM mine WHERE position_id IS NOT NULL
    UNION
    SELECT s.head_position_id FROM mine
    JOIN subgroups s ON s.id = mine.subgroup_id
    WHERE s.head_position_id IS NOT NULL
  )
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE pa.position_id IN (SELECT position_id FROM run_positions)
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
  UNION
  SELECT sm.person_id
  FROM mine
  JOIN subgroup_members sm ON sm.subgroup_id = mine.subgroup_id
  WHERE sm.left_at IS NULL
$$;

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
  mine AS (
    SELECT rm.position_id, rm.subgroup_id
    FROM requirement_effective_managers() rm JOIN req ON req.id = rm.requirement_id
  ),
  chair_positions AS (
    SELECT position_id FROM mine WHERE position_id IS NOT NULL
    UNION
    SELECT s.head_position_id FROM mine
    JOIN subgroups s ON s.id = mine.subgroup_id
    WHERE s.head_position_id IS NOT NULL
  )
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE pa.position_id IN (SELECT position_id FROM chair_positions)
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
$$;
