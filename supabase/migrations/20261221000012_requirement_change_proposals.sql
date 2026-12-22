-- Phase 20.5b: change proposals (PLAN Phase 20, decision 6).
--
-- Once a requirement is published and its fix window is over, making it
-- harder (earlier or new date, higher amount or target, officer confirmation
-- switched on) or adding a requirement to a term that is already published
-- is a PROPOSAL with a reason. It takes effect only when approved:
--   * by the presiding officer, or
--   * by a vote of the executive board's voting members,
-- as the group has set. All of the group's own settings, in
-- `groups.settings -> 'general'` (mirrored in lib/utils/settings.ts):
--   requirement_change_approver     'presiding_officer' (default) | 'exec_board'
--   board_vote_rule                 'majority_all' (default) | 'majority_voting'
--                                   | 'two_thirds' | 'unanimous'
--   board_tie_rule                  'fails' (default) | 'presiding_decides'
--   requirement_change_notice_days  0..30, default 7: a date set or moved by
--                                   an approved change must be at least this
--                                   far away when the change is approved
-- Every write goes through the functions below; the tables have no write
-- policies. A strict program stays closed: no proposal can change it.

-- ── 1. Settings readers ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION group_general_choice(p_group_id uuid, p_key text, p_allowed text[], p_default text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT g.settings -> 'general' ->> p_key
    FROM groups g
    WHERE g.id = p_group_id
      AND jsonb_typeof(g.settings -> 'general' -> p_key) = 'string'
      AND g.settings -> 'general' ->> p_key = ANY (p_allowed)
  ), p_default);
$$;

REVOKE ALL ON FUNCTION group_general_choice(uuid, text, text[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION group_general_choice(uuid, text, text[], text) TO service_role;

CREATE OR REPLACE FUNCTION requirement_change_notice(p_group_id uuid)
RETURNS interval
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT make_interval(days => coalesce((
    SELECT CASE
      WHEN jsonb_typeof(v) = 'number' AND v::text ~ '^[0-9]{1,2}$' AND v::text::int <= 30
        THEN v::text::int
    END
    FROM (SELECT g.settings -> 'general' -> 'requirement_change_notice_days' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), 7));
$$;

REVOKE ALL ON FUNCTION requirement_change_notice(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_change_notice(uuid) TO service_role;

-- ── 2. Tables ────────────────────────────────────────────────────────────────

CREATE TABLE requirement_change_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  requirement_id uuid NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
  -- 'publish' = add this draft to a term that is already published;
  -- 'change'  = the new values in `changes`.
  kind text NOT NULL CHECK (kind IN ('publish', 'change')),
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  reason text NOT NULL CHECK (length(btrim(reason)) >= 3),
  -- The rules as they stood when it was proposed; a later change of the
  -- settings does not move the goalposts of an open proposal.
  approver text NOT NULL CHECK (approver IN ('presiding_officer', 'exec_board')),
  vote_rule text NOT NULL CHECK (vote_rule IN ('majority_all', 'majority_voting', 'two_thirds', 'unanimous')),
  tie_rule text NOT NULL CHECK (tie_rule IN ('fails', 'presiding_decides')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'declined', 'withdrawn')),
  -- A tied board vote waiting for the presiding officer.
  tied boolean NOT NULL DEFAULT false,
  proposed_by uuid NOT NULL REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES persons(id),
  decided_at timestamptz,
  decision_note text
);

CREATE INDEX requirement_change_proposals_group_idx
  ON requirement_change_proposals (group_id, status);
-- One open proposal per requirement at a time.
CREATE UNIQUE INDEX requirement_change_proposals_one_open
  ON requirement_change_proposals (requirement_id) WHERE status = 'pending';

CREATE TABLE requirement_change_votes (
  proposal_id uuid NOT NULL REFERENCES requirement_change_proposals(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id),
  vote text NOT NULL CHECK (vote IN ('yes', 'no', 'abstain')),
  voted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (proposal_id, person_id)
);

-- ── 3. Who is who ────────────────────────────────────────────────────────────

-- Groups where I hold the presiding office right now.
CREATE OR REPLACE FUNCTION get_my_presiding_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.group_id FROM positions p
  WHERE p.is_presiding_officer IS TRUE
    AND p.id IN (SELECT get_my_position_ids())
$$;

REVOKE ALL ON FUNCTION get_my_presiding_group_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_presiding_group_ids() TO authenticated, service_role;

-- Groups on whose executive board I have a vote right now.
CREATE OR REPLACE FUNCTION get_my_board_vote_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.group_id FROM subgroups s
  WHERE s.subgroup_type = 'exec_board'
    AND s.group_id IN (SELECT get_my_group_ids())
    AND EXISTS (
      SELECT 1 FROM subgroup_current_members(s.id) m
      WHERE m.person_id = (SELECT get_my_person_id()) AND m.is_voting
    )
$$;

REVOKE ALL ON FUNCTION get_my_board_vote_group_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_board_vote_group_ids() TO authenticated, service_role;

-- ── 3b. Who to tell (defined after the visibility helper in section 4) ───────

-- ── 4. Who sees a proposal ───────────────────────────────────────────────────
-- Admins, the people who run the requirement, whoever proposed it, the
-- presiding officer, and board members with a vote. Not the members it would
-- affect: they are told when it is approved.

ALTER TABLE requirement_change_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirement_change_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY requirement_change_proposals_select ON requirement_change_proposals FOR SELECT
  USING (
    group_id IN (SELECT get_my_admin_group_ids())
    OR group_id IN (SELECT get_my_presiding_group_ids())
    OR group_id IN (SELECT get_my_board_vote_group_ids())
    OR requirement_id IN (SELECT get_my_run_requirement_ids())
    OR proposed_by = (SELECT get_my_person_id())
  );

CREATE OR REPLACE FUNCTION get_my_visible_change_proposal_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cp.id FROM requirement_change_proposals cp
  WHERE cp.group_id IN (SELECT get_my_admin_group_ids())
     OR cp.group_id IN (SELECT get_my_presiding_group_ids())
     OR cp.group_id IN (SELECT get_my_board_vote_group_ids())
     OR cp.requirement_id IN (SELECT get_my_run_requirement_ids())
     OR cp.proposed_by = (SELECT get_my_person_id())
$$;

REVOKE ALL ON FUNCTION get_my_visible_change_proposal_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_visible_change_proposal_ids() TO authenticated, service_role;

CREATE POLICY requirement_change_votes_select ON requirement_change_votes FOR SELECT
  USING (proposal_id IN (SELECT get_my_visible_change_proposal_ids()));

GRANT SELECT ON requirement_change_proposals, requirement_change_votes TO authenticated;
GRANT ALL ON requirement_change_proposals, requirement_change_votes TO service_role;

-- The people who are asked to decide a proposal, for notices. A signed-in
-- caller gets an answer only for a proposal they can see.
CREATE OR REPLACE FUNCTION requirement_change_decider_person_ids(p_proposal_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH cp AS (
    SELECT c.* FROM requirement_change_proposals c
    WHERE c.id = p_proposal_id AND c.status = 'pending'
      AND (auth.uid() IS NULL OR c.id IN (SELECT get_my_visible_change_proposal_ids()))
  )
  SELECT m.person_id
  FROM cp
  JOIN subgroups s ON s.group_id = cp.group_id AND s.subgroup_type = 'exec_board'
  CROSS JOIN LATERAL subgroup_current_members(s.id) m
  WHERE cp.approver = 'exec_board' AND NOT cp.tied AND m.is_voting
  UNION
  SELECT pa.person_id
  FROM cp
  JOIN positions p ON p.group_id = cp.group_id AND p.is_presiding_officer IS TRUE
  JOIN position_assignments pa ON pa.position_id = p.id
    AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
  WHERE cp.approver = 'presiding_officer' OR cp.tied
$$;

REVOKE ALL ON FUNCTION requirement_change_decider_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_change_decider_person_ids(uuid) TO authenticated, service_role;

-- The members an approved proposal touches: everyone who holds the
-- requirement and has not finished it. Same visibility rule.
CREATE OR REPLACE FUNCTION requirement_change_affected_person_ids(p_proposal_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ra.person_id
  FROM requirement_change_proposals cp
  JOIN requirement_assignments ra ON ra.requirement_id = cp.requirement_id
  WHERE cp.id = p_proposal_id AND cp.status = 'approved'
    AND (auth.uid() IS NULL OR cp.id IN (SELECT get_my_visible_change_proposal_ids()))
    AND ra.voided_at IS NULL AND ra.status IN ('pending', 'submitted')
$$;

REVOKE ALL ON FUNCTION requirement_change_affected_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_change_affected_person_ids(uuid) TO authenticated, service_role;

-- ── 5. The guards let an approved change through ─────────────────────────────
-- `app.approved_change` is set only inside apply_requirement_change below,
-- for this transaction. Everything else about the two guards is as in
-- migration 20261221000009.

CREATE OR REPLACE FUNCTION guard_requirement_publish()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_signed_in boolean := auth.uid() IS NOT NULL;
  v_approved boolean := coalesce(current_setting('app.approved_change', true), '') = '1';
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

  IF v_signed_in AND NOT v_approved
     AND NEW.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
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

  -- A late addition (the publish step only) is a harder change: it needs an
  -- approved proposal, which carries the reason.
  IF v_signed_in AND TG_OP = 'UPDATE'
     AND (NOT v_approved OR length(btrim(coalesce(NEW.late_reason, ''))) < 3)
     AND EXISTS (
       SELECT 1 FROM requirements o
       WHERE o.group_id = NEW.group_id AND o.term_id = NEW.term_id AND o.id <> NEW.id
         AND o.stage = 'published' AND o.published_at < now() - requirement_fix_window(NEW.group_id)
     ) THEN
    RAISE EXCEPTION 'Adding a requirement after the others were published needs approval'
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

-- ── 6. Counting a board vote ─────────────────────────────────────────────────
-- p_n = voting members now; the rest are their votes so far.
-- Returns pass | fail | tie | open.

CREATE OR REPLACE FUNCTION board_vote_outcome(p_rule text, p_n int, p_yes int, p_no int, p_abstain int)
RETURNS text
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  v_left int := greatest(p_n - p_yes - p_no - p_abstain, 0);
BEGIN
  IF p_n <= 0 THEN
    RETURN 'open';
  END IF;

  IF p_rule = 'unanimous' THEN
    IF p_no > 0 THEN RETURN 'fail'; END IF;
    IF v_left > 0 THEN RETURN 'open'; END IF;
    RETURN CASE WHEN p_yes > 0 THEN 'pass' ELSE 'fail' END;
  END IF;

  IF p_rule = 'two_thirds' THEN  -- of those voting yes or no
    IF p_yes > 0 AND p_yes * 3 >= 2 * (p_yes + p_no + v_left) THEN RETURN 'pass'; END IF;
    IF (p_yes + v_left) * 3 < 2 * (p_yes + v_left + p_no) THEN RETURN 'fail'; END IF;
    IF v_left > 0 THEN RETURN 'open'; END IF;
    RETURN 'fail';
  END IF;

  IF p_rule = 'majority_voting' THEN  -- more yes than no; abstentions set aside
    IF p_yes > p_no + v_left THEN RETURN 'pass'; END IF;
    IF p_no > p_yes + v_left THEN RETURN 'fail'; END IF;
    IF v_left > 0 THEN RETURN 'open'; END IF;
    RETURN CASE WHEN p_yes > 0 THEN 'tie' ELSE 'fail' END;
  END IF;

  -- majority_all: more than half of the whole board says yes.
  IF p_yes * 2 > p_n THEN RETURN 'pass'; END IF;
  IF (p_yes + v_left) * 2 < p_n THEN RETURN 'fail'; END IF;
  IF v_left > 0 THEN RETURN 'open'; END IF;
  RETURN CASE WHEN p_yes = p_no THEN 'tie' ELSE 'fail' END;
END $$;

-- ── 7. Applying an approved proposal (internal) ──────────────────────────────

CREATE OR REPLACE FUNCTION apply_requirement_change(p_proposal_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cp requirement_change_proposals;
  r requirements;
  v_due timestamptz;
  v_occurs timestamptz;
BEGIN
  SELECT * INTO cp FROM requirement_change_proposals WHERE id = p_proposal_id;
  SELECT * INTO r FROM requirements WHERE id = cp.requirement_id FOR UPDATE;

  v_due := CASE WHEN cp.changes ? 'due_at' THEN (cp.changes ->> 'due_at')::timestamptz ELSE r.due_at END;
  v_occurs := CASE WHEN cp.changes ? 'occurs_at' THEN (cp.changes ->> 'occurs_at')::timestamptz ELSE r.occurs_at END;

  -- Members get fair warning: a date this change sets or brings forward (or
  -- the date of a requirement added late) must still be far enough away.
  IF (cp.kind = 'publish' OR v_due IS DISTINCT FROM r.due_at)
     AND v_due IS NOT NULL AND v_due < now() + requirement_change_notice(cp.group_id) THEN
    RAISE EXCEPTION 'The due date gives members too little notice. Withdraw this and propose a later date.'
      USING ERRCODE = '22023';
  END IF;
  IF (cp.kind = 'publish' OR v_occurs IS DISTINCT FROM r.occurs_at)
     AND v_occurs IS NOT NULL AND v_occurs < now() + requirement_change_notice(cp.group_id) THEN
    RAISE EXCEPTION 'The date gives members too little notice. Withdraw this and propose a later date.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.approved_change', '1', true);
  IF cp.kind = 'publish' THEN
    UPDATE requirements
    SET stage = 'published', late_reason = cp.reason
    WHERE id = r.id AND stage = 'draft';
    IF NOT FOUND THEN
      PERFORM set_config('app.approved_change', '', true);
      RAISE EXCEPTION 'That requirement is no longer a draft' USING ERRCODE = '22023';
    END IF;
  ELSE
    UPDATE requirements
    SET due_at = v_due,
        occurs_at = v_occurs,
        amount_cents = CASE WHEN cp.changes ? 'amount_cents'
                            THEN (cp.changes ->> 'amount_cents')::int ELSE amount_cents END,
        quota_target = CASE WHEN cp.changes ? 'quota_target'
                            THEN (cp.changes ->> 'quota_target')::numeric ELSE quota_target END,
        requires_verification = CASE WHEN cp.changes ? 'requires_verification'
                            THEN (cp.changes ->> 'requires_verification')::boolean
                            ELSE requires_verification END
    WHERE id = r.id;
  END IF;
  PERFORM set_config('app.approved_change', '', true);

  IF cp.kind = 'publish' THEN
    PERFORM sync_requirement_assignments(cp.group_id);
  END IF;
END $$;

REVOKE ALL ON FUNCTION apply_requirement_change(uuid) FROM PUBLIC;

-- ── 8. Proposing ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION propose_requirement_change(p_requirement_id uuid, p_changes jsonb, p_reason text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r requirements;
  v_me uuid := get_my_person_id();
  v_is_admin boolean;
  v_kind text;
  v_changes jsonb := '{}'::jsonb;
  v_key text;
  v_id uuid;
  v_notice interval;
BEGIN
  SELECT * INTO r FROM requirements WHERE id = p_requirement_id;
  IF r.id IS NULL OR v_me IS NULL THEN
    RAISE EXCEPTION 'That requirement was not found' USING ERRCODE = '42501';
  END IF;
  v_is_admin := r.group_id IN (SELECT get_my_admin_group_ids());
  IF NOT r.is_active THEN
    RAISE EXCEPTION 'An archived requirement cannot be changed' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Say why this change is needed' USING ERRCODE = '22023';
  END IF;
  IF r.program_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM requirement_programs p WHERE p.id = r.program_id AND p.firmness = 'strict'
  ) AND (r.stage = 'published' OR EXISTS (
    SELECT 1 FROM requirements o
    WHERE o.program_id = r.program_id AND o.id <> r.id
      AND o.stage = 'published' AND o.published_at < now() - requirement_fix_window(r.group_id)
  )) THEN
    RAISE EXCEPTION 'This is part of a strict program: it cannot be changed once published'
      USING ERRCODE = '42501';
  END IF;
  v_notice := requirement_change_notice(r.group_id);

  IF r.stage = 'draft' THEN
    -- Adding a requirement is an admin's job (decision 2).
    IF NOT v_is_admin THEN
      RAISE EXCEPTION 'Only an admin can propose adding a requirement' USING ERRCODE = '42501';
    END IF;
    v_kind := 'publish';
    IF coalesce(r.due_at, r.occurs_at) IS NOT NULL
       AND least(coalesce(r.due_at, r.occurs_at), coalesce(r.occurs_at, r.due_at)) < now() + v_notice THEN
      RAISE EXCEPTION 'Its date gives members too little notice. Move the date later first.'
        USING ERRCODE = '22023';
    END IF;
  ELSE
    IF NOT v_is_admin AND r.id NOT IN (SELECT get_my_chaired_requirement_ids()) THEN
      RAISE EXCEPTION 'Only an admin or the chair can propose a change' USING ERRCODE = '42501';
    END IF;
    v_kind := 'change';
    IF jsonb_typeof(coalesce(p_changes, 'null'::jsonb)) <> 'object' THEN
      RAISE EXCEPTION 'Nothing to change' USING ERRCODE = '22023';
    END IF;
    FOR v_key IN SELECT jsonb_object_keys(p_changes) LOOP
      IF v_key NOT IN ('due_at', 'occurs_at', 'amount_cents', 'quota_target', 'requires_verification') THEN
        RAISE EXCEPTION 'That cannot be changed by a proposal' USING ERRCODE = '22023';
      END IF;
    END LOOP;
    -- Keep only what really differs (the casts also reject nonsense).
    IF p_changes ? 'due_at' AND (p_changes ->> 'due_at')::timestamptz IS DISTINCT FROM r.due_at THEN
      v_changes := v_changes || jsonb_build_object('due_at', p_changes -> 'due_at');
      IF (p_changes ->> 'due_at')::timestamptz < now() + v_notice THEN
        RAISE EXCEPTION 'That due date gives members too little notice' USING ERRCODE = '22023';
      END IF;
    END IF;
    IF p_changes ? 'occurs_at' AND (p_changes ->> 'occurs_at')::timestamptz IS DISTINCT FROM r.occurs_at THEN
      v_changes := v_changes || jsonb_build_object('occurs_at', p_changes -> 'occurs_at');
      IF (p_changes ->> 'occurs_at')::timestamptz < now() + v_notice THEN
        RAISE EXCEPTION 'That date gives members too little notice' USING ERRCODE = '22023';
      END IF;
    END IF;
    IF p_changes ? 'amount_cents' AND (p_changes ->> 'amount_cents')::int IS DISTINCT FROM r.amount_cents THEN
      IF (p_changes ->> 'amount_cents')::int < 0 THEN
        RAISE EXCEPTION 'An amount cannot be negative' USING ERRCODE = '22023';
      END IF;
      v_changes := v_changes || jsonb_build_object('amount_cents', p_changes -> 'amount_cents');
    END IF;
    IF p_changes ? 'quota_target' AND (p_changes ->> 'quota_target')::numeric IS DISTINCT FROM r.quota_target THEN
      IF (p_changes ->> 'quota_target')::numeric <= 0 THEN
        RAISE EXCEPTION 'A target must be more than zero' USING ERRCODE = '22023';
      END IF;
      v_changes := v_changes || jsonb_build_object('quota_target', p_changes -> 'quota_target');
    END IF;
    IF p_changes ? 'requires_verification'
       AND (p_changes ->> 'requires_verification')::boolean IS DISTINCT FROM r.requires_verification THEN
      v_changes := v_changes || jsonb_build_object('requires_verification', p_changes -> 'requires_verification');
    END IF;
    IF v_changes = '{}'::jsonb THEN
      RAISE EXCEPTION 'Nothing to change' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM requirement_change_proposals
             WHERE requirement_id = r.id AND status = 'pending') THEN
    RAISE EXCEPTION 'This requirement already has a change waiting for a decision'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO requirement_change_proposals
    (group_id, requirement_id, kind, changes, reason, approver, vote_rule, tie_rule, proposed_by)
  VALUES (
    r.group_id, r.id, v_kind, v_changes, btrim(p_reason),
    group_general_choice(r.group_id, 'requirement_change_approver',
      ARRAY['presiding_officer', 'exec_board'], 'presiding_officer'),
    group_general_choice(r.group_id, 'board_vote_rule',
      ARRAY['majority_all', 'majority_voting', 'two_thirds', 'unanimous'], 'majority_all'),
    group_general_choice(r.group_id, 'board_tie_rule',
      ARRAY['fails', 'presiding_decides'], 'fails'),
    v_me
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION propose_requirement_change(uuid, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION propose_requirement_change(uuid, jsonb, text) TO authenticated;

-- ── 9. Withdrawing: whoever proposed it, or an admin ─────────────────────────

CREATE OR REPLACE FUNCTION withdraw_requirement_change(p_proposal_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  UPDATE requirement_change_proposals
  SET status = 'withdrawn', tied = false, decided_by = v_me, decided_at = now()
  WHERE id = p_proposal_id AND status = 'pending'
    AND (proposed_by = v_me OR group_id IN (SELECT get_my_admin_group_ids()));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That proposal is not waiting, or is not yours to withdraw'
      USING ERRCODE = '42501';
  END IF;
  RETURN 'withdrawn';
END $$;

REVOKE ALL ON FUNCTION withdraw_requirement_change(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION withdraw_requirement_change(uuid) TO authenticated;

-- ── 10. The presiding officer decides ────────────────────────────────────────
-- When the group's approver is the presiding officer, or to break a tied
-- board vote where the group's tie rule says so.

CREATE OR REPLACE FUNCTION decide_requirement_change(p_proposal_id uuid, p_approve boolean, p_note text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cp requirement_change_proposals;
  v_me uuid := get_my_person_id();
BEGIN
  SELECT * INTO cp FROM requirement_change_proposals WHERE id = p_proposal_id FOR UPDATE;
  IF cp.id IS NULL OR v_me IS NULL
     OR cp.group_id NOT IN (SELECT get_my_presiding_group_ids()) THEN
    RAISE EXCEPTION 'Only the presiding officer can decide this' USING ERRCODE = '42501';
  END IF;
  IF cp.status <> 'pending' THEN
    RAISE EXCEPTION 'This proposal has already been decided' USING ERRCODE = '22023';
  END IF;
  IF cp.approver = 'exec_board' AND NOT cp.tied THEN
    RAISE EXCEPTION 'This one is decided by a vote of the executive board' USING ERRCODE = '42501';
  END IF;

  IF p_approve THEN
    PERFORM apply_requirement_change(cp.id);
  END IF;
  UPDATE requirement_change_proposals
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
      tied = false, decided_by = v_me, decided_at = now(),
      decision_note = nullif(btrim(coalesce(p_note, '')), '')
  WHERE id = cp.id;
  RETURN CASE WHEN p_approve THEN 'approved' ELSE 'declined' END;
END $$;

REVOKE ALL ON FUNCTION decide_requirement_change(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION decide_requirement_change(uuid, boolean, text) TO authenticated;

-- ── 11. A board member votes ─────────────────────────────────────────────────
-- A vote can be changed until the proposal is decided. Only the votes of
-- people who have a vote on the board right now are counted. Returns the
-- proposal's state afterwards: pending | tied | approved | declined.

CREATE OR REPLACE FUNCTION vote_requirement_change(p_proposal_id uuid, p_vote text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cp requirement_change_proposals;
  v_me uuid := get_my_person_id();
  v_board uuid;
  v_n int; v_yes int; v_no int; v_abstain int;
  v_outcome text;
BEGIN
  SELECT * INTO cp FROM requirement_change_proposals WHERE id = p_proposal_id FOR UPDATE;
  IF cp.id IS NULL OR v_me IS NULL
     OR cp.group_id NOT IN (SELECT get_my_board_vote_group_ids()) THEN
    RAISE EXCEPTION 'Only voting members of the executive board can vote on this'
      USING ERRCODE = '42501';
  END IF;
  IF cp.status <> 'pending' THEN
    RAISE EXCEPTION 'This proposal has already been decided' USING ERRCODE = '22023';
  END IF;
  IF cp.approver <> 'exec_board' THEN
    RAISE EXCEPTION 'This one is decided by the presiding officer' USING ERRCODE = '42501';
  END IF;
  IF p_vote NOT IN ('yes', 'no', 'abstain') THEN
    RAISE EXCEPTION 'A vote is yes, no or abstain' USING ERRCODE = '22023';
  END IF;

  INSERT INTO requirement_change_votes (proposal_id, person_id, vote)
  VALUES (cp.id, v_me, p_vote)
  ON CONFLICT (proposal_id, person_id) DO UPDATE SET vote = EXCLUDED.vote, voted_at = now();

  SELECT s.id INTO v_board FROM subgroups s
  WHERE s.group_id = cp.group_id AND s.subgroup_type = 'exec_board';
  SELECT count(*),
         count(*) FILTER (WHERE v.vote = 'yes'),
         count(*) FILTER (WHERE v.vote = 'no'),
         count(*) FILTER (WHERE v.vote = 'abstain')
  INTO v_n, v_yes, v_no, v_abstain
  FROM subgroup_current_members(v_board) m
  LEFT JOIN requirement_change_votes v ON v.proposal_id = cp.id AND v.person_id = m.person_id
  WHERE m.is_voting;

  v_outcome := board_vote_outcome(cp.vote_rule, v_n, v_yes, v_no, v_abstain);
  IF v_outcome = 'tie' AND cp.tie_rule = 'fails' THEN
    v_outcome := 'fail';
  END IF;

  IF v_outcome = 'pass' THEN
    PERFORM apply_requirement_change(cp.id);
    UPDATE requirement_change_proposals
    SET status = 'approved', tied = false, decided_at = now() WHERE id = cp.id;
    RETURN 'approved';
  ELSIF v_outcome = 'fail' THEN
    UPDATE requirement_change_proposals
    SET status = 'declined', tied = false, decided_at = now() WHERE id = cp.id;
    RETURN 'declined';
  END IF;
  UPDATE requirement_change_proposals SET tied = (v_outcome = 'tie') WHERE id = cp.id;
  RETURN CASE WHEN v_outcome = 'tie' THEN 'tied' ELSE 'pending' END;
END $$;

REVOKE ALL ON FUNCTION vote_requirement_change(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vote_requirement_change(uuid, text) TO authenticated;

-- ── 12. Reading proposals for the screen ─────────────────────────────────────
-- Through a function, because someone asked to decide must see what is
-- proposed even where RLS hides the requirement from them (a member on the
-- board does not see drafts). Only proposals the caller may see come back:
-- open ones, and those decided in the last 14 days. p_term_id NULL = any term.

CREATE OR REPLACE FUNCTION get_requirement_change_proposals(p_group_id uuid, p_term_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC, x.id), '[]'::jsonb)
  FROM (
    SELECT cp.id, cp.requirement_id, cp.kind, cp.changes, cp.reason, cp.approver,
           cp.vote_rule, cp.tie_rule, cp.status, cp.tied, cp.proposed_by, cp.created_at,
           cp.decided_at, cp.decision_note,
           proposer.full_name AS proposer_name,
           decider.full_name AS decided_by_name,
           jsonb_build_object(
             'title', r.title, 'kind', r.kind, 'due_at', r.due_at, 'occurs_at', r.occurs_at,
             'amount_cents', r.amount_cents, 'quota_target', r.quota_target,
             'quota_unit', r.quota_unit, 'requires_verification', r.requires_verification
           ) AS requirement,
           coalesce((
             SELECT jsonb_agg(jsonb_build_object('person_id', v.person_id, 'vote', v.vote))
             FROM requirement_change_votes v WHERE v.proposal_id = cp.id
           ), '[]'::jsonb) AS votes
    FROM requirement_change_proposals cp
    JOIN requirements r ON r.id = cp.requirement_id
    JOIN persons proposer ON proposer.id = cp.proposed_by
    LEFT JOIN persons decider ON decider.id = cp.decided_by
    WHERE cp.group_id = p_group_id AND (p_term_id IS NULL OR r.term_id = p_term_id)
      AND cp.id IN (SELECT get_my_visible_change_proposal_ids())
      AND (cp.status = 'pending' OR cp.decided_at > now() - interval '14 days')
  ) x
$$;

REVOKE ALL ON FUNCTION get_requirement_change_proposals(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_requirement_change_proposals(uuid, uuid) TO authenticated;

-- What the caller is in this group for proposals, and who votes on the board.
CREATE OR REPLACE FUNCTION get_requirement_change_context(p_group_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'is_presiding', p_group_id IN (SELECT get_my_presiding_group_ids()),
    'is_board_voter', p_group_id IN (SELECT get_my_board_vote_group_ids()),
    'voter_ids', coalesce((
      SELECT jsonb_agg(m.person_id)
      FROM subgroups s
      CROSS JOIN LATERAL subgroup_current_members(s.id) m
      WHERE s.group_id = p_group_id AND s.subgroup_type = 'exec_board' AND m.is_voting
        AND p_group_id IN (SELECT get_my_group_ids())
    ), '[]'::jsonb),
    'has_presiding_officer', EXISTS (
      SELECT 1 FROM positions p
      JOIN position_assignments pa ON pa.position_id = p.id
        AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
      WHERE p.group_id = p_group_id AND p.is_presiding_officer IS TRUE
        AND p_group_id IN (SELECT get_my_group_ids())
    )
  )
$$;

REVOKE ALL ON FUNCTION get_requirement_change_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_requirement_change_context(uuid) TO authenticated;
