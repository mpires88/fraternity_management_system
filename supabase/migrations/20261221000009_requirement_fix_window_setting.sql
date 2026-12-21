-- Phase 20.5a, fix window as a chapter setting (user decision 2026-12-21):
-- how long after publishing an admin can still correct a requirement is the
-- group's own setting, `general.requirement_fix_hours` in `groups.settings`
-- (whole hours, 0 to 168; 0 = locked the moment it is published; missing or
-- not a sane number = 48). Replaces the fixed 48 hours of migration
-- 20261221000008; the two guards are otherwise unchanged.
-- Mirrors `groupOwnFixWindowHours` in lib/utils/settings.ts.

CREATE OR REPLACE FUNCTION requirement_fix_window(p_group_id uuid)
RETURNS interval
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT make_interval(hours => coalesce((
    SELECT CASE
      WHEN jsonb_typeof(v) = 'number' AND v::text ~ '^[0-9]{1,3}$' AND v::text::int <= 168
        THEN v::text::int
    END
    FROM (SELECT g.settings -> 'general' -> 'requirement_fix_hours' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), 48));
$$;

REVOKE ALL ON FUNCTION requirement_fix_window(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_fix_window(uuid) TO authenticated, service_role;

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
      AND o.stage = 'published' AND o.published_at < now() - requirement_fix_window(NEW.group_id)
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
         AND o.stage = 'published' AND o.published_at < now() - requirement_fix_window(NEW.group_id)
     ) THEN
    RAISE EXCEPTION 'Adding a requirement after the others were published needs a reason'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION guard_requirement_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_strict boolean;
  v_is_admin boolean;
  v_fixing boolean;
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

  v_is_admin := OLD.group_id IN (SELECT get_my_admin_group_ids());
  -- For a short while after publishing, an admin can still correct mistakes.
  v_fixing := v_is_admin AND OLD.stage = 'published'
    AND OLD.published_at > now() - requirement_fix_window(OLD.group_id);

  -- Never after publishing, fix window or not: it has been handed out.
  IF OLD.stage = 'published' AND (
    NEW.kind IS DISTINCT FROM OLD.kind
    OR NEW.term_id IS DISTINCT FROM OLD.term_id
    OR NEW.assign_to IS DISTINCT FROM OLD.assign_to
    OR NEW.audience_role_type_ids IS DISTINCT FROM OLD.audience_role_type_ids
    OR NEW.audience_status_ids IS DISTINCT FROM OLD.audience_status_ids
    OR NEW.audience_position_ids IS DISTINCT FROM OLD.audience_position_ids
    OR NEW.audience_subgroup_ids IS DISTINCT FROM OLD.audience_subgroup_ids
  ) THEN
    RAISE EXCEPTION 'Once a requirement is published, its kind, term and who it is for cannot change'
      USING ERRCODE = '42501';
  END IF;

  -- The lock applies to everyone, admins included, once the fix window is over.
  IF OLD.stage = 'published' AND NOT v_fixing THEN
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

    IF (NEW.due_at IS NOT NULL AND (OLD.due_at IS NULL OR NEW.due_at < OLD.due_at))
       OR (NEW.occurs_at IS NOT NULL AND (OLD.occurs_at IS NULL OR NEW.occurs_at < OLD.occurs_at))
       OR (NEW.amount_cents IS NOT NULL AND (OLD.amount_cents IS NULL OR NEW.amount_cents > OLD.amount_cents))
       OR (NEW.quota_target IS NOT NULL AND (OLD.quota_target IS NULL OR NEW.quota_target > OLD.quota_target))
       OR (NEW.requires_verification AND NOT OLD.requires_verification)
       OR (NEW.is_active AND NOT OLD.is_active) THEN
      RAISE EXCEPTION 'This requirement is published: it can be made easier, but making it harder needs approval'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_is_admin THEN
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

DROP FUNCTION IF EXISTS requirement_fix_window();
