-- Phase 20.5a: draft -> published -> locked.
--
--   * A requirement is built as a DRAFT: members do not see it and nobody is
--     assigned. Publishing is one deliberate step by an admin.
--   * Once PUBLISHED it is locked: it can be made easier (later date, lower
--     target, archived) but not harder (earlier date, higher target, officer
--     confirmation switched on, different audience, kind or term). Harder
--     changes will go through approved proposals (20.5b); until then they
--     are refused, admins included.
--   * In a STRICT program nothing about the rules changes after publishing,
--     easier or harder, and nothing is added to it on a later day. Wording
--     (title, details) stays editable everywhere. Excuses are unaffected.
--   * Publishing on a later day than something already published in the same
--     term is a late addition and needs a reason, which members are shown.
-- Existing requirements are live already, so they start as published.

ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'published'
    CHECK (stage IN ('draft', 'published')),
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_by uuid REFERENCES persons(id),
  ADD COLUMN IF NOT EXISTS late_reason text;

UPDATE requirements SET published_at = created_at WHERE stage = 'published' AND published_at IS NULL;

-- 1. Members do not see drafts ---------------------------------------------------

DROP POLICY IF EXISTS requirements_select ON requirements;
CREATE POLICY requirements_select ON requirements FOR SELECT
USING (
  group_id IN (SELECT get_my_group_ids())
  AND (
    stage = 'published'
    OR group_id IN (SELECT get_my_admin_group_ids())
    OR id IN (SELECT get_my_run_requirement_ids())
  )
);

DROP POLICY IF EXISTS requirements_oversight_select ON requirements;
CREATE POLICY requirements_oversight_select ON requirements FOR SELECT
USING (
  stage = 'published'
  AND group_id IN (SELECT get_my_overseen_group_ids('can_view_requirements'))
);

-- 2. Publishing ------------------------------------------------------------------

CREATE OR REPLACE FUNCTION guard_requirement_publish()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_signed_in boolean := auth.uid() IS NOT NULL;
  v_becoming_published boolean;
BEGIN
  IF v_signed_in AND TG_OP = 'UPDATE' AND OLD.stage = 'published' AND NEW.stage = 'draft' THEN
    RAISE EXCEPTION 'A published requirement cannot go back to a draft'
      USING ERRCODE = '42501';
  END IF;

  v_becoming_published := NEW.stage = 'published'
    AND (TG_OP = 'INSERT' OR OLD.stage = 'draft');
  IF NOT v_becoming_published THEN
    RETURN NEW;
  END IF;

  IF v_signed_in AND NEW.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only an admin can publish a requirement' USING ERRCODE = '42501';
  END IF;

  IF v_signed_in THEN
    NEW.published_at := now();
    NEW.published_by := get_my_person_id();
  ELSE
    NEW.published_at := coalesce(NEW.published_at, now());
  END IF;

  -- A strict program is closed once it has been published.
  IF v_signed_in AND NEW.program_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM requirement_programs p
    WHERE p.id = NEW.program_id AND p.firmness = 'strict'
  ) AND EXISTS (
    SELECT 1 FROM requirements o
    WHERE o.program_id = NEW.program_id AND o.id <> NEW.id
      AND o.stage = 'published' AND o.published_at::date < CURRENT_DATE
  ) THEN
    RAISE EXCEPTION 'A strict program cannot get new requirements after it is published'
      USING ERRCODE = '42501';
  END IF;

  -- A late addition (the publish step only) needs a reason.
  IF v_signed_in AND TG_OP = 'UPDATE'
     AND length(btrim(coalesce(NEW.late_reason, ''))) < 3
     AND EXISTS (
       SELECT 1 FROM requirements o
       WHERE o.group_id = NEW.group_id AND o.term_id = NEW.term_id AND o.id <> NEW.id
         AND o.stage = 'published' AND o.published_at::date < CURRENT_DATE
     ) THEN
    RAISE EXCEPTION 'Adding a requirement after the others were published needs a reason'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirements_publish_guard ON requirements;
CREATE TRIGGER requirements_publish_guard
  BEFORE INSERT OR UPDATE OF stage ON requirements
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_publish();

-- 3. Locked once published ---------------------------------------------------------
-- Same as migration 20261221000003 plus the lock. Mirrors
-- lib/utils/requirement-stage.ts (lockedChangeProblem): keep the two in step.

CREATE OR REPLACE FUNCTION guard_requirement_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_strict boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- service role / cron / migrations
  END IF;

  IF NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A requirement cannot be moved to another group or creator'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.stage = 'published' AND (
    NEW.published_at IS DISTINCT FROM OLD.published_at
    OR NEW.published_by IS DISTINCT FROM OLD.published_by
    OR NEW.late_reason IS DISTINCT FROM OLD.late_reason
  ) THEN
    RAISE EXCEPTION 'The publishing record of a requirement cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  -- The lock applies to everyone, admins included.
  IF OLD.stage = 'published' THEN
    v_strict := EXISTS (
      SELECT 1 FROM requirement_programs p
      WHERE p.id IN (OLD.program_id, NEW.program_id) AND p.firmness = 'strict'
    );

    IF v_strict AND (
      NEW.due_at IS DISTINCT FROM OLD.due_at
      OR NEW.occurs_at IS DISTINCT FROM OLD.occurs_at
      OR NEW.amount_cents IS DISTINCT FROM OLD.amount_cents
      OR NEW.quota_target IS DISTINCT FROM OLD.quota_target
      OR NEW.quota_unit IS DISTINCT FROM OLD.quota_unit
      OR NEW.requires_verification IS DISTINCT FROM OLD.requires_verification
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.program_id IS DISTINCT FROM OLD.program_id
    ) THEN
      RAISE EXCEPTION 'This is part of a strict program: once published, only its wording can change'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.term_id IS DISTINCT FROM OLD.term_id
       OR NEW.assign_to IS DISTINCT FROM OLD.assign_to
       OR NEW.audience_role_type_ids IS DISTINCT FROM OLD.audience_role_type_ids
       OR NEW.audience_status_ids IS DISTINCT FROM OLD.audience_status_ids
       OR NEW.audience_position_ids IS DISTINCT FROM OLD.audience_position_ids
       OR NEW.audience_subgroup_ids IS DISTINCT FROM OLD.audience_subgroup_ids
       OR (NEW.due_at IS NOT NULL AND (OLD.due_at IS NULL OR NEW.due_at < OLD.due_at))
       OR (NEW.occurs_at IS NOT NULL AND (OLD.occurs_at IS NULL OR NEW.occurs_at < OLD.occurs_at))
       OR (NEW.amount_cents IS NOT NULL AND (OLD.amount_cents IS NULL OR NEW.amount_cents > OLD.amount_cents))
       OR (NEW.quota_target IS NOT NULL AND (OLD.quota_target IS NULL OR NEW.quota_target > OLD.quota_target))
       OR (NEW.requires_verification AND NOT OLD.requires_verification)
       OR (NEW.is_active AND NOT OLD.is_active) THEN
      RAISE EXCEPTION 'This requirement is published: it can be made easier, but making it harder needs approval'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF OLD.group_id IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  -- From here on the caller is the chair, not an admin.
  IF NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.term_id IS DISTINCT FROM OLD.term_id
     OR NEW.program_id IS DISTINCT FROM OLD.program_id
     OR NEW.stage IS DISTINCT FROM OLD.stage THEN
    RAISE EXCEPTION 'Only an admin can publish or archive a requirement or change its kind, term or program'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

-- 4. A strict program stays strict once something in it is published ----------------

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
  IF auth.uid() IS NOT NULL
     AND OLD.firmness = 'strict' AND NEW.firmness <> 'strict'
     AND EXISTS (
       SELECT 1 FROM requirements r
       WHERE r.program_id = OLD.id AND r.stage = 'published' AND r.is_active
     ) THEN
    RAISE EXCEPTION 'A strict program cannot be made flexible once it is published'
      USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- 5. Drafts are never handed out ------------------------------------------------------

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
    AND r.stage = 'published'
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
      AND r.stage = 'published'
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
    AND r.stage = 'published'
    AND r.assign_to <> 'custom'
    AND coalesce(r.occurs_at, r.due_at, 'infinity'::timestamptz) >= now()
    AND (p_person_id IS NULL OR a.person_id = p_person_id)
  ON CONFLICT (requirement_id, person_id) DO NOTHING;

  GET DIAGNOSTICS v_added = ROW_COUNT;
  RETURN v_added;
END $$;

REVOKE ALL ON FUNCTION sync_requirement_assignments(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION sync_requirement_assignments(uuid, uuid) TO service_role;
