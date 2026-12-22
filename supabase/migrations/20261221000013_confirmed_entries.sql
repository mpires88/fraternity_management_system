-- Phase 20.7: entries that name another member, confirmed by them
-- (PLAN Phase 20, decision 9).
--
-- A requirement that members log entries toward (kind 'quota') now says who
-- confirms each entry:
--   'runners'       the people who run it approve each entry (as before; default)
--   'none'          an entry counts the moment the member logs it
--   'named_member'  every entry names another member of the group, and counts
--                   only once THAT person confirms it
-- and, for 'named_member', whether each named person counts once
-- ("interview 10 brothers" = 10 different brothers).
--
-- Progress is now recounted in the database whenever an entry is added,
-- confirmed or removed, because the person confirming is an ordinary member
-- who cannot write to someone else's assignment.

-- ── 1. Columns ───────────────────────────────────────────────────────────────

ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS entry_confirmation text NOT NULL DEFAULT 'runners'
    CHECK (entry_confirmation IN ('none', 'runners', 'named_member')),
  ADD COLUMN IF NOT EXISTS count_each_person_once boolean NOT NULL DEFAULT false;

ALTER TABLE requirement_progress_entries
  ADD COLUMN IF NOT EXISTS with_person_id uuid REFERENCES persons(id);

CREATE INDEX IF NOT EXISTS requirement_progress_entries_with_person_idx
  ON requirement_progress_entries (with_person_id) WHERE with_person_id IS NOT NULL;

-- ── 2. The guards ────────────────────────────────────────────────────────────
-- guard_requirement_write: as in 20261221000012, plus the two new columns
-- are frozen once published (after the fix window).

CREATE OR REPLACE FUNCTION guard_requirement_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_strict boolean;
  v_is_admin boolean;
  v_fixing boolean;
  v_approved boolean := coalesce(current_setting('app.approved_change', true), '') = '1';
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

  -- How entries are confirmed is part of what members were told.
  IF OLD.stage = 'published' AND NOT v_fixing AND (
    NEW.entry_confirmation IS DISTINCT FROM OLD.entry_confirmation
    OR NEW.count_each_person_once IS DISTINCT FROM OLD.count_each_person_once
  ) THEN
    RAISE EXCEPTION 'Once a requirement is published, how its entries are confirmed cannot change'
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

    IF ((NEW.due_at IS NOT NULL AND (OLD.due_at IS NULL OR NEW.due_at < OLD.due_at))
       OR (NEW.occurs_at IS NOT NULL AND (OLD.occurs_at IS NULL OR NEW.occurs_at < OLD.occurs_at))
       OR (NEW.amount_cents IS NOT NULL AND (OLD.amount_cents IS NULL OR NEW.amount_cents > OLD.amount_cents))
       OR (NEW.quota_target IS NOT NULL AND (OLD.quota_target IS NULL OR NEW.quota_target > OLD.quota_target))
       OR (NEW.requires_verification AND NOT OLD.requires_verification)
       OR (NEW.is_active AND NOT OLD.is_active))
       AND NOT v_approved THEN
      RAISE EXCEPTION 'This requirement is published: it can be made easier, but making it harder needs approval'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_is_admin OR v_approved THEN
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

-- guard_requirement_assignment_write: as in 20261221000005, plus it lets the
-- progress recount (section 4) through.

CREATE OR REPLACE FUNCTION guard_requirement_assignment_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req requirements%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL
     OR coalesce(current_setting('app.progress_sync', true), '') = '1' THEN
    RETURN NEW;  -- service role / cron / migrations / the progress recount below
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

-- ── 3. Logging an entry ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION guard_requirement_progress_entry_insert()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req requirements%ROWTYPE;
  v_owner uuid;
  v_officer boolean;
  v_me uuid;
BEGIN
  SELECT r.* INTO v_req
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = NEW.assignment_id;
  SELECT ra.person_id INTO v_owner FROM requirement_assignments ra WHERE ra.id = NEW.assignment_id;

  -- Whoever writes it: an entry that names someone names a current member of
  -- the group other than the person it counts for, once where that is the rule.
  IF NEW.with_person_id IS NOT NULL THEN
    IF NEW.with_person_id = v_owner THEN
      RAISE EXCEPTION 'An entry cannot name the person it counts for' USING ERRCODE = '22023';
    END IF;
    IF NOT is_person_in_group(NEW.with_person_id, v_req.group_id) THEN
      RAISE EXCEPTION 'The other person must be a member of this group' USING ERRCODE = '22023';
    END IF;
    IF v_req.count_each_person_once AND EXISTS (
      SELECT 1 FROM requirement_progress_entries e
      WHERE e.assignment_id = NEW.assignment_id AND e.with_person_id = NEW.with_person_id
    ) THEN
      RAISE EXCEPTION 'That person is already on this list: each person counts once'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  v_me := get_my_person_id();
  v_officer := v_req.group_id IN (SELECT get_my_admin_group_ids())
    OR NEW.assignment_id IN (SELECT get_my_run_assignment_ids());

  IF v_req.entry_confirmation = 'named_member' AND v_req.kind = 'quota' THEN
    IF NEW.with_person_id IS NULL THEN
      RAISE EXCEPTION 'Say which member this was with' USING ERRCODE = '22023';
    END IF;
    -- Only the person named can make it count (or an admin, section 5).
    IF NEW.approved_by IS NOT NULL
       AND v_req.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
      RAISE EXCEPTION 'The member named confirms this entry' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_officer THEN
    RETURN NEW;
  END IF;

  -- From here on the caller logs on their own assignment.
  IF v_req.kind = 'payment' THEN
    RAISE EXCEPTION 'Only an officer can record a payment' USING ERRCODE = '42501';
  END IF;
  IF NEW.logged_by IS DISTINCT FROM v_me THEN
    RAISE EXCEPTION 'Progress you log is logged as you' USING ERRCODE = '42501';
  END IF;
  IF v_req.kind = 'quota' AND v_req.entry_confirmation = 'none' THEN
    NEW.approved_by := v_me;  -- counts at once: nobody confirms
  ELSIF NEW.approved_by IS NOT NULL THEN
    RAISE EXCEPTION 'Progress you log needs to be confirmed' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

-- Changing an entry: who it names never changes, and on a 'named_member'
-- requirement only the person named (through confirm_progress_entry) or an
-- admin makes it count; the people who run it can still remove it.
CREATE OR REPLACE FUNCTION guard_requirement_progress_entry_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req requirements%ROWTYPE;
BEGIN
  IF NEW.assignment_id IS DISTINCT FROM OLD.assignment_id
     OR NEW.with_person_id IS DISTINCT FROM OLD.with_person_id
     OR NEW.logged_by IS DISTINCT FROM OLD.logged_by THEN
    RAISE EXCEPTION 'An entry cannot be moved or re-attributed' USING ERRCODE = '42501';
  END IF;
  IF auth.uid() IS NULL
     OR coalesce(current_setting('app.entry_confirm', true), '') = '1' THEN
    RETURN NEW;
  END IF;

  SELECT r.* INTO v_req
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = OLD.assignment_id;

  IF OLD.with_person_id IS NOT NULL AND v_req.entry_confirmation = 'named_member'
     AND NEW.approved_by IS DISTINCT FROM OLD.approved_by
     AND v_req.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'The member named confirms this entry' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirement_progress_entries_guard_update ON requirement_progress_entries;
CREATE TRIGGER requirement_progress_entries_guard_update
  BEFORE UPDATE ON requirement_progress_entries
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_progress_entry_update();

-- ── 4. Progress is counted here ──────────────────────────────────────────────
-- The same sum the app made (dal/requirements.ts recomputeAssignmentProgress):
-- payments count every entry, anything else counts confirmed entries; reaching
-- the target completes an open assignment. Nothing un-completes.

CREATE OR REPLACE FUNCTION recount_requirement_assignment(p_assignment_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
  v_target numeric;
  v_sum numeric;
BEGIN
  SELECT r.kind,
         CASE WHEN r.kind = 'payment' THEN r.amount_cents::numeric ELSE r.quota_target END
  INTO v_kind, v_target
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = p_assignment_id;
  IF v_kind IS NULL THEN
    RETURN;
  END IF;

  SELECT coalesce(sum(e.amount), 0) INTO v_sum
  FROM requirement_progress_entries e
  WHERE e.assignment_id = p_assignment_id
    AND (v_kind = 'payment' OR e.approved_by IS NOT NULL);

  PERFORM set_config('app.progress_sync', '1', true);
  UPDATE requirement_assignments ra
  SET progress = v_sum,
      status = CASE WHEN coalesce(v_target, 0) > 0 AND v_sum >= v_target
                         AND ra.status IN ('pending', 'submitted')
                    THEN 'complete' ELSE ra.status END,
      completed_at = CASE WHEN coalesce(v_target, 0) > 0 AND v_sum >= v_target
                               AND ra.status IN ('pending', 'submitted')
                          THEN now() ELSE ra.completed_at END
  WHERE ra.id = p_assignment_id
    AND (ra.progress IS DISTINCT FROM v_sum
         OR (coalesce(v_target, 0) > 0 AND v_sum >= v_target
             AND ra.status IN ('pending', 'submitted')));
  PERFORM set_config('app.progress_sync', '', true);
END $$;

REVOKE ALL ON FUNCTION recount_requirement_assignment(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION requirement_progress_entries_recount()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM recount_requirement_assignment(
    CASE WHEN TG_OP = 'DELETE' THEN OLD.assignment_id ELSE NEW.assignment_id END
  );
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS requirement_progress_entries_recount ON requirement_progress_entries;
CREATE TRIGGER requirement_progress_entries_recount
  AFTER INSERT OR DELETE OR UPDATE OF amount, approved_by ON requirement_progress_entries
  FOR EACH ROW EXECUTE FUNCTION requirement_progress_entries_recount();

-- ── 5. The person named answers ──────────────────────────────────────────────
-- Confirm: the entry counts, recorded as confirmed by them. Decline ("that
-- did not happen"): the entry is removed. Only the person named, only while
-- it is unconfirmed. Returns what the app needs to tell the person who
-- logged it.

CREATE OR REPLACE FUNCTION confirm_progress_entry(p_entry_id uuid, p_confirm boolean)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e requirement_progress_entries;
  v_group uuid;
  v_requirement uuid;
  v_title text;
BEGIN
  SELECT * INTO e FROM requirement_progress_entries WHERE id = p_entry_id FOR UPDATE;
  IF e.id IS NULL OR v_me IS NULL OR e.with_person_id IS DISTINCT FROM v_me THEN
    RAISE EXCEPTION 'That entry is not waiting for you' USING ERRCODE = '42501';
  END IF;
  IF e.approved_by IS NOT NULL THEN
    RAISE EXCEPTION 'That entry has already been confirmed' USING ERRCODE = '22023';
  END IF;
  SELECT r.group_id, r.id, r.title INTO v_group, v_requirement, v_title
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = e.assignment_id;
  IF NOT is_person_in_group(v_me, v_group) THEN
    RAISE EXCEPTION 'That entry is not waiting for you' USING ERRCODE = '42501';
  END IF;

  IF p_confirm THEN
    PERFORM set_config('app.entry_confirm', '1', true);
    UPDATE requirement_progress_entries SET approved_by = v_me WHERE id = e.id;
    PERFORM set_config('app.entry_confirm', '', true);
  ELSE
    DELETE FROM requirement_progress_entries WHERE id = e.id;
  END IF;

  RETURN jsonb_build_object(
    'group_id', v_group, 'requirement_id', v_requirement, 'requirement_title', v_title,
    'logged_by', e.logged_by,
    'answered_by_name', (SELECT p.full_name FROM persons p WHERE p.id = v_me)
  );
END $$;

REVOKE ALL ON FUNCTION confirm_progress_entry(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION confirm_progress_entry(uuid, boolean) TO authenticated;

-- Entries in a group that wait for the caller's confirmation.
CREATE OR REPLACE FUNCTION get_entries_awaiting_my_confirmation(p_group_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at, x.id), '[]'::jsonb)
  FROM (
    SELECT e.id, e.amount, e.occurred_on, e.note, e.created_at,
           r.id AS requirement_id, r.title AS requirement_title, r.quota_unit,
           owner.full_name AS person_name
    FROM requirement_progress_entries e
    JOIN requirement_assignments ra ON ra.id = e.assignment_id
    JOIN requirements r ON r.id = ra.requirement_id
    JOIN persons owner ON owner.id = ra.person_id
    WHERE e.with_person_id = (SELECT get_my_person_id())
      AND e.approved_by IS NULL
      AND r.group_id = p_group_id
      AND r.is_active AND ra.voided_at IS NULL
      AND p_group_id IN (SELECT get_my_group_ids())
  ) x
$$;

REVOKE ALL ON FUNCTION get_entries_awaiting_my_confirmation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_entries_awaiting_my_confirmation(uuid) TO authenticated;

-- The members the caller can name on an entry for one of their own
-- assignments: current members of the group, not themselves, and where each
-- person counts once, not someone already named.
CREATE OR REPLACE FUNCTION get_entry_partner_options(p_assignment_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name)
                            ORDER BY p.full_name), '[]'::jsonb)
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  JOIN LATERAL (
    SELECT DISTINCT gm.person_id
    FROM group_memberships gm
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = r.group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
  ) m ON true
  JOIN persons p ON p.id = m.person_id
  WHERE ra.id = p_assignment_id
    AND ra.person_id = (SELECT get_my_person_id())
    AND r.entry_confirmation = 'named_member'
    AND p.id <> ra.person_id
    AND NOT (r.count_each_person_once AND EXISTS (
      SELECT 1 FROM requirement_progress_entries e
      WHERE e.assignment_id = ra.id AND e.with_person_id = p.id
    ))
$$;

REVOKE ALL ON FUNCTION get_entry_partner_options(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_entry_partner_options(uuid) TO authenticated;
