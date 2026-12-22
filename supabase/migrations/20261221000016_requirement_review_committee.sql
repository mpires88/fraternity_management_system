-- Phase 20.10: the review committee (PLAN decision 8).
--
-- A group may name one of its subgroups as its review committee (for the
-- pilot: the Honor Board) and a grace period in days. An obligation still
-- unfinished that long after its due date is referred to the committee:
-- one case per member per term. The committee records a decision with a
-- note: no action / a new deadline / a follow-up obligation for that member
-- only / a change of status. A follow-up that is not finished comes back to
-- the same case.
--
-- Settings live with the group's own basics:
--   groups.settings -> general -> review_committee_subgroup_id  (absent = off)
--   groups.settings -> general -> review_grace_days             (default 7)

-- ── Settings readers ─────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION review_committee_subgroup(p_group_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id
  FROM groups g
  JOIN subgroups s
    ON s.group_id = g.id
   AND s.id::text = g.settings -> 'general' ->> 'review_committee_subgroup_id'
   AND s.archived_at IS NULL
  WHERE g.id = p_group_id
$$;

CREATE OR REPLACE FUNCTION review_grace(p_group_id uuid)
RETURNS interval
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT make_interval(days => coalesce((
    SELECT CASE
      WHEN jsonb_typeof(v) = 'number' AND v::text ~ '^[0-9]{1,2}$' AND v::text::int <= 60
        THEN v::text::int
    END
    FROM (SELECT g.settings -> 'general' -> 'review_grace_days' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), 7));
$$;

REVOKE ALL ON FUNCTION review_committee_subgroup(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION review_grace(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION review_committee_subgroup(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION review_grace(uuid) TO authenticated, service_role;

-- Groups whose review committee I sit on.
CREATE OR REPLACE FUNCTION get_my_review_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id
  FROM groups g
  JOIN subgroup_members sm ON sm.subgroup_id = review_committee_subgroup(g.id)
  WHERE g.id IN (SELECT get_my_group_ids())
    AND sm.person_id = (SELECT get_my_person_id())
    AND sm.left_at IS NULL
$$;

REVOKE ALL ON FUNCTION get_my_review_group_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_review_group_ids() TO authenticated, service_role;

-- ── Tables ───────────────────────────────────────────────────────────────────

CREATE TABLE requirement_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id),
  term_id uuid NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  -- open: waiting for the committee. waiting: decided, the member has until
  -- `waiting_until`. closed: nothing more to do.
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'waiting', 'closed')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  waiting_until timestamptz,
  closed_at timestamptz,
  UNIQUE (group_id, person_id, term_id)
);
CREATE INDEX requirement_review_cases_group_idx ON requirement_review_cases (group_id, status);

CREATE TABLE requirement_review_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES requirement_review_cases(id) ON DELETE CASCADE,
  -- An obligation is referred once: it never opens a second case.
  assignment_id uuid NOT NULL UNIQUE REFERENCES requirement_assignments(id) ON DELETE CASCADE,
  is_follow_up boolean NOT NULL DEFAULT false,
  referred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX requirement_review_items_case_idx ON requirement_review_items (case_id);

CREATE TABLE requirement_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES requirement_review_cases(id) ON DELETE CASCADE,
  decision text NOT NULL
    CHECK (decision IN ('no_action', 'new_deadline', 'follow_up', 'status_change')),
  note text NOT NULL CHECK (length(btrim(note)) BETWEEN 3 AND 2000),
  decided_by uuid NOT NULL REFERENCES persons(id),
  decided_at timestamptz NOT NULL DEFAULT now(),
  new_due_at timestamptz,
  follow_up_requirement_id uuid REFERENCES requirements(id) ON DELETE SET NULL,
  status_id uuid REFERENCES status_definitions(id),
  previous_status_id uuid REFERENCES status_definitions(id)
);
CREATE INDEX requirement_review_decisions_case_idx ON requirement_review_decisions (case_id);

-- A follow-up obligation points back at its case.
ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS review_case_id uuid
    REFERENCES requirement_review_cases(id) ON DELETE SET NULL;

ALTER TABLE requirement_review_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirement_review_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirement_review_decisions ENABLE ROW LEVEL SECURITY;

-- The member, the admins, and the committee — but never a committee member's
-- own case through the committee door. Nothing is written directly: the
-- functions below do it.
CREATE POLICY requirement_review_cases_select ON requirement_review_cases
  FOR SELECT TO authenticated
  USING (
    person_id = (SELECT get_my_person_id())
    OR group_id IN (SELECT get_my_admin_group_ids())
    OR group_id IN (SELECT get_my_review_group_ids())
  );

CREATE POLICY requirement_review_items_select ON requirement_review_items
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM requirement_review_cases c WHERE c.id = case_id));

CREATE POLICY requirement_review_decisions_select ON requirement_review_decisions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM requirement_review_cases c WHERE c.id = case_id));

REVOKE ALL ON requirement_review_cases, requirement_review_items, requirement_review_decisions
  FROM anon, authenticated;
GRANT SELECT ON requirement_review_cases, requirement_review_items, requirement_review_decisions
  TO authenticated;

-- ── Referral ─────────────────────────────────────────────────────────────────

-- Is this assignment still owed.
CREATE OR REPLACE FUNCTION review_item_unfinished(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    WHERE ra.id = p_assignment_id
      AND ra.voided_at IS NULL
      AND ra.status NOT IN ('complete', 'waived')
      AND r.is_active
  )
$$;

REVOKE ALL ON FUNCTION review_item_unfinished(uuid) FROM PUBLIC;

-- Refer what is overdue past the grace period, bring back cases whose new
-- deadline or follow-up ran out, and close cases with nothing left. Safe to
-- call any number of times. A signed-in caller may run it for a group they
-- belong to; the service role (cron) for one group or, with NULL, for all.
-- Returns the cases that were opened or reopened, so the app can tell people.
CREATE OR REPLACE FUNCTION refer_overdue_requirements(p_group_id uuid DEFAULT NULL)
RETURNS TABLE (case_id uuid, group_id uuid, person_id uuid, reopened boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g record;
  a record;
  r record;
  v_case uuid;
  v_status text;
  v_touched uuid[] := '{}';
  v_reopened uuid[] := '{}';
BEGIN
  IF auth.uid() IS NOT NULL
     AND (p_group_id IS NULL OR p_group_id NOT IN (SELECT get_my_group_ids())) THEN
    RETURN;
  END IF;

  FOR g IN
    SELECT gr.id, review_grace(gr.id) AS grace
    FROM groups gr
    WHERE (p_group_id IS NULL OR gr.id = p_group_id)
      AND review_committee_subgroup(gr.id) IS NOT NULL
  LOOP
    -- Rates are settled when their requirement closes: do that first.
    FOR r IN
      SELECT q.id FROM requirements q
      WHERE q.group_id = g.id AND q.kind = 'attendance_rate'
        AND q.stage = 'published' AND q.is_active
    LOOP
      PERFORM recount_attendance_rate(r.id);
    END LOOP;

    -- 1. Newly overdue obligations.
    FOR a IN
      SELECT ra.id, ra.person_id, q.term_id
      FROM requirement_assignments ra
      JOIN requirements q ON q.id = ra.requirement_id
      LEFT JOIN terms t ON t.id = q.term_id
      WHERE q.group_id = g.id
        AND q.stage = 'published' AND q.is_active
        AND q.review_case_id IS NULL
        AND ra.voided_at IS NULL
        AND ra.status NOT IN ('complete', 'waived')
        AND coalesce(
              q.due_at,
              CASE WHEN q.kind = 'attendance_rate' THEN (t.ends_on + 1)::timestamptz END
            ) < now() - g.grace
        AND NOT EXISTS (SELECT 1 FROM requirement_review_items i WHERE i.assignment_id = ra.id)
      ORDER BY ra.person_id
    LOOP
      SELECT c.id, c.status INTO v_case, v_status
      FROM requirement_review_cases c
      WHERE c.group_id = g.id AND c.person_id = a.person_id AND c.term_id = a.term_id;
      IF v_case IS NULL THEN
        INSERT INTO requirement_review_cases (group_id, person_id, term_id)
        VALUES (g.id, a.person_id, a.term_id)
        RETURNING id INTO v_case;
        v_touched := v_touched || v_case;
      ELSIF v_status <> 'open' THEN
        UPDATE requirement_review_cases c
        SET status = 'open', waiting_until = NULL, closed_at = NULL
        WHERE c.id = v_case;
        v_touched := v_touched || v_case;
        v_reopened := v_reopened || v_case;
      END IF;
      INSERT INTO requirement_review_items (case_id, assignment_id) VALUES (v_case, a.id);
    END LOOP;

    -- 2. A new deadline or a follow-up ran out with something still owed:
    --    back to the committee, in the same case.
    FOR a IN
      SELECT c.id FROM requirement_review_cases c
      WHERE c.group_id = g.id AND c.status = 'waiting' AND c.waiting_until < now()
        AND EXISTS (
          SELECT 1 FROM requirement_review_items i
          WHERE i.case_id = c.id AND review_item_unfinished(i.assignment_id)
        )
    LOOP
      UPDATE requirement_review_cases c SET status = 'open', waiting_until = NULL WHERE c.id = a.id;
      v_touched := v_touched || a.id;
      v_reopened := v_reopened || a.id;
    END LOOP;

    -- 3. Nothing left owed: the case closes by itself.
    UPDATE requirement_review_cases c
    SET status = 'closed', closed_at = now(), waiting_until = NULL
    WHERE c.group_id = g.id AND c.status IN ('open', 'waiting')
      AND NOT (c.id = ANY (v_touched))
      AND NOT EXISTS (
        SELECT 1 FROM requirement_review_items i
        WHERE i.case_id = c.id AND review_item_unfinished(i.assignment_id)
      );
  END LOOP;

  RETURN QUERY
    SELECT c.id, c.group_id, c.person_id, c.id = ANY (v_reopened)
    FROM requirement_review_cases c
    WHERE c.id = ANY (v_touched);
END $$;

REVOKE ALL ON FUNCTION refer_overdue_requirements(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION refer_overdue_requirements(uuid) TO authenticated, service_role;

-- ── Deciding ─────────────────────────────────────────────────────────────────

-- A committee member records the decision on someone else's open case.
CREATE OR REPLACE FUNCTION decide_review_case(
  p_case_id uuid,
  p_decision text,
  p_note text,
  p_due_at timestamptz DEFAULT NULL,
  p_follow_up_kind text DEFAULT NULL,
  p_follow_up_title text DEFAULT NULL,
  p_follow_up_amount_cents integer DEFAULT NULL,
  p_status_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := (SELECT get_my_person_id());
  c requirement_review_cases;
  v_committee uuid;
  v_requirement uuid;
  v_assignment uuid;
  v_previous uuid;
BEGIN
  SELECT * INTO c FROM requirement_review_cases WHERE id = p_case_id FOR UPDATE;
  IF c.id IS NULL OR v_me IS NULL
     OR c.group_id NOT IN (SELECT get_my_review_group_ids()) THEN
    RAISE EXCEPTION 'Only the review committee can decide a case' USING ERRCODE = '42501';
  END IF;
  IF c.person_id = v_me THEN
    RAISE EXCEPTION 'You cannot decide your own case' USING ERRCODE = '42501';
  END IF;
  IF c.status <> 'open' THEN
    RAISE EXCEPTION 'This case is not waiting for a decision' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_note, ''))) < 3 THEN
    RAISE EXCEPTION 'A decision needs a note' USING ERRCODE = '22023';
  END IF;
  IF p_decision IN ('new_deadline', 'follow_up') AND (p_due_at IS NULL OR p_due_at <= now()) THEN
    RAISE EXCEPTION 'Choose a date in the future' USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'no_action' THEN
    UPDATE requirement_review_cases
    SET status = 'closed', closed_at = now(), waiting_until = NULL WHERE id = c.id;

  ELSIF p_decision = 'new_deadline' THEN
    UPDATE requirement_review_cases
    SET status = 'waiting', waiting_until = p_due_at WHERE id = c.id;

  ELSIF p_decision = 'follow_up' THEN
    IF p_follow_up_kind NOT IN ('task', 'payment')
       OR length(btrim(coalesce(p_follow_up_title, ''))) < 3 THEN
      RAISE EXCEPTION 'A follow-up needs a title and a kind' USING ERRCODE = '22023';
    END IF;
    IF p_follow_up_kind = 'payment' AND coalesce(p_follow_up_amount_cents, 0) <= 0 THEN
      RAISE EXCEPTION 'A fine needs an amount' USING ERRCODE = '22023';
    END IF;
    v_committee := review_committee_subgroup(c.group_id);

    -- The committee's decision is itself the approval (no admin step).
    PERFORM set_config('app.approved_change', '1', true);
    INSERT INTO requirements (
      group_id, term_id, created_by, title, kind, amount_cents, due_at,
      requires_verification, assign_to, stage, review_case_id
    ) VALUES (
      c.group_id, c.term_id, v_me, btrim(p_follow_up_title), p_follow_up_kind,
      CASE WHEN p_follow_up_kind = 'payment' THEN p_follow_up_amount_cents END, p_due_at,
      p_follow_up_kind = 'task', 'custom', 'published', c.id
    ) RETURNING id INTO v_requirement;
    PERFORM set_config('app.approved_change', '', true);

    -- Run by the committee; for this member only.
    INSERT INTO requirement_managers (requirement_id, subgroup_id, created_by)
    VALUES (v_requirement, v_committee, v_me);
    PERFORM set_config('app.progress_sync', '1', true);
    INSERT INTO requirement_assignments (requirement_id, person_id)
    VALUES (v_requirement, c.person_id)
    RETURNING id INTO v_assignment;
    PERFORM set_config('app.progress_sync', '', true);
    INSERT INTO requirement_review_items (case_id, assignment_id, is_follow_up)
    VALUES (c.id, v_assignment, true);

    UPDATE requirement_review_cases
    SET status = 'waiting', waiting_until = p_due_at WHERE id = c.id;

  ELSIF p_decision = 'status_change' THEN
    IF p_status_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM status_definitions s
      WHERE s.id = p_status_id AND (s.group_id IS NULL OR s.group_id = c.group_id)
    ) THEN
      RAISE EXCEPTION 'Choose a status of this group' USING ERRCODE = '22023';
    END IF;
    SELECT gm.status_id INTO v_previous
    FROM group_memberships gm
    WHERE gm.group_id = c.group_id AND gm.person_id = c.person_id AND gm.ended_at IS NULL
    ORDER BY gm.started_at DESC NULLS LAST LIMIT 1;
    -- The recorded decision applies the change directly.
    UPDATE group_memberships gm SET status_id = p_status_id
    WHERE gm.group_id = c.group_id AND gm.person_id = c.person_id AND gm.ended_at IS NULL;
    UPDATE requirement_review_cases
    SET status = 'closed', closed_at = now(), waiting_until = NULL WHERE id = c.id;

  ELSE
    RAISE EXCEPTION 'Unknown decision' USING ERRCODE = '22023';
  END IF;

  INSERT INTO requirement_review_decisions (
    case_id, decision, note, decided_by, new_due_at,
    follow_up_requirement_id, status_id, previous_status_id
  ) VALUES (
    c.id, p_decision, btrim(p_note), v_me,
    CASE WHEN p_decision IN ('new_deadline', 'follow_up') THEN p_due_at END,
    v_requirement,
    CASE WHEN p_decision = 'status_change' THEN p_status_id END,
    CASE WHEN p_decision = 'status_change' THEN v_previous END
  );

  RETURN jsonb_build_object(
    'group_id', c.group_id, 'person_id', c.person_id,
    'decision', p_decision, 'follow_up_requirement_id', v_requirement
  );
END $$;

REVOKE ALL ON FUNCTION decide_review_case(uuid, text, text, timestamptz, text, text, integer, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION decide_review_case(uuid, text, text, timestamptz, text, text, integer, uuid) TO authenticated;

-- ── Readers ──────────────────────────────────────────────────────────────────

-- One case with everything the committee looks at. Internal: the callers
-- below decide who may see which case.
CREATE OR REPLACE FUNCTION review_case_json(p_case_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', c.id,
    'person_id', c.person_id,
    'person_name', p.full_name,
    'term_id', c.term_id,
    'status', c.status,
    'opened_at', c.opened_at,
    'waiting_until', c.waiting_until,
    'closed_at', c.closed_at,
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'assignment_id', ra.id,
        'requirement_id', q.id,
        'title', q.title,
        'kind', q.kind,
        'due_at', q.due_at,
        'amount_cents', q.amount_cents,
        'quota_target', q.quota_target,
        'quota_unit', q.quota_unit,
        'status', ra.status,
        'progress', ra.progress,
        'note', ra.note,
        'voided', ra.voided_at IS NOT NULL,
        'is_follow_up', i.is_follow_up,
        'referred_at', i.referred_at,
        'excuse', (
          SELECT jsonb_build_object(
            'status', x.status, 'reason', x.reason,
            'decision_note', x.decision_note, 'created_at', x.created_at)
          FROM requirement_excuse_requests x
          WHERE x.assignment_id = ra.id AND x.status <> 'withdrawn'
          ORDER BY x.created_at DESC LIMIT 1
        )
      ) ORDER BY i.is_follow_up, q.due_at NULLS LAST, q.title)
      FROM requirement_review_items i
      JOIN requirement_assignments ra ON ra.id = i.assignment_id
      JOIN requirements q ON q.id = ra.requirement_id
      WHERE i.case_id = c.id
    ), '[]'::jsonb),
    'decisions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'decision', d.decision,
        'note', d.note,
        'decided_by_name', dp.full_name,
        'decided_at', d.decided_at,
        'new_due_at', d.new_due_at,
        'follow_up_title', fq.title,
        'status_name', sd.name
      ) ORDER BY d.decided_at DESC)
      FROM requirement_review_decisions d
      JOIN persons dp ON dp.id = d.decided_by
      LEFT JOIN requirements fq ON fq.id = d.follow_up_requirement_id
      LEFT JOIN status_definitions sd ON sd.id = d.status_id
      WHERE d.case_id = c.id
    ), '[]'::jsonb)
  )
  FROM requirement_review_cases c
  JOIN persons p ON p.id = c.person_id
  WHERE c.id = p_case_id
$$;

REVOKE ALL ON FUNCTION review_case_json(uuid) FROM PUBLIC;

-- The committee's (and the admins') list for one group. A committee member
-- who is not an admin never gets their own case here.
CREATE OR REPLACE FUNCTION get_review_cases(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := (SELECT get_my_person_id());
  v_member boolean := p_group_id IN (SELECT get_my_review_group_ids());
  v_admin boolean := p_group_id IN (SELECT get_my_admin_group_ids());
  v_committee uuid := review_committee_subgroup(p_group_id);
BEGIN
  IF NOT (v_member OR v_admin) THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'can_decide', v_member,
    'committee_name', (SELECT s.name FROM subgroups s WHERE s.id = v_committee),
    'grace_days', extract(day FROM review_grace(p_group_id))::int,
    'cases', coalesce((
      SELECT jsonb_agg(review_case_json(c.id) ORDER BY c.opened_at DESC)
      FROM requirement_review_cases c
      WHERE c.group_id = p_group_id AND c.person_id <> v_me
    ), '[]'::jsonb)
  );
END $$;

-- The member's own cases in one group: they are told they were referred,
-- why, and what was decided.
CREATE OR REPLACE FUNCTION get_my_review_cases(p_group_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'committee_name',
      (SELECT s.name FROM subgroups s WHERE s.id = review_committee_subgroup(p_group_id)),
    'cases', coalesce((
      SELECT jsonb_agg(review_case_json(c.id) ORDER BY c.opened_at DESC)
      FROM requirement_review_cases c
      WHERE c.group_id = p_group_id AND c.person_id = (SELECT get_my_person_id())
    ), '[]'::jsonb)
  )
$$;

-- Who to tell about a case (for notifications): the committee, without the
-- member the case is about.
CREATE OR REPLACE FUNCTION get_review_committee_person_ids(p_group_id uuid, p_except uuid DEFAULT NULL)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sm.person_id
  FROM subgroup_members sm
  WHERE sm.subgroup_id = review_committee_subgroup(p_group_id)
    AND sm.left_at IS NULL
    AND sm.person_id IS DISTINCT FROM p_except
    AND (auth.uid() IS NULL OR p_group_id IN (SELECT get_my_group_ids()))
$$;

REVOKE ALL ON FUNCTION get_review_cases(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_my_review_cases(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_review_committee_person_ids(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_review_cases(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_my_review_cases(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_review_committee_person_ids(uuid, uuid) TO authenticated, service_role;
