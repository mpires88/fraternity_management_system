-- Phase 29.1: house chores — chores, turns, marking done, checking,
-- misses, excuses and the term tally.
--
-- Rules decided by the owner on 2026-12-12 and 2026-12-28 (docs/PLAN.md).
-- A chore is a kind of job. A turn is one person doing it once. A shared
-- chore is several turns in one slot, each person marking their own part.
-- A turn snapshots the chore's rules when it is made, so changing a chore
-- later leaves past turns as they were.
--
-- Who sees what: a turn is visible to the person whose turn it is and to
-- the people who manage the house (house manager and group admins).
-- Everything that changes a turn goes through a function below; there are
-- no direct writes.

-- ── House rules ──────────────────────────────────────────────────────────
CREATE TABLE chore_settings (
  group_id uuid PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  -- a house uses fines or points, not both
  consequence text NOT NULL DEFAULT 'none' CHECK (consequence IN ('none', 'fines', 'points')),
  -- a missed chore is offered to anyone in the group (Phase 29.2)
  open_missed boolean NOT NULL DEFAULT false,
  claim_minutes integer NOT NULL DEFAULT 60 CHECK (claim_minutes BETWEEN 5 AND 1440),
  swap_mode text NOT NULL DEFAULT 'off' CHECK (swap_mode IN ('off', 'ask', 'free')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES persons(id) ON DELETE SET NULL
);
ALTER TABLE chore_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chore_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON chore_settings TO authenticated;
CREATE POLICY chore_settings_select ON chore_settings FOR SELECT TO authenticated
  USING (group_id IN (SELECT get_my_group_ids()));

-- ── Chores ───────────────────────────────────────────────────────────────
CREATE TABLE chores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  -- "what done looks like", one line each
  checklist text[] NOT NULL DEFAULT '{}',
  requires_photo boolean NOT NULL DEFAULT false,
  -- true: counts once a house manager has checked it; false: when marked
  needs_check boolean NOT NULL DEFAULT true,
  -- what a miss costs, and what picking a missed one up earns. Money in
  -- cents, points in tenths (half a point is 5). The house's consequence
  -- setting decides which pair is used.
  penalty_cents integer NOT NULL DEFAULT 0 CHECK (penalty_cents BETWEEN 0 AND 100000),
  reward_cents integer NOT NULL DEFAULT 0 CHECK (reward_cents >= 0),
  penalty_tenths integer NOT NULL DEFAULT 0 CHECK (penalty_tenths BETWEEN 0 AND 10000),
  reward_tenths integer NOT NULL DEFAULT 0 CHECK (reward_tenths >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- the reward must be smaller than the penalty, or missing would pay
  CONSTRAINT chores_reward_below_penalty CHECK (
    (reward_cents = 0 OR reward_cents < penalty_cents)
    AND (reward_tenths = 0 OR reward_tenths < penalty_tenths)
  )
);
CREATE INDEX chores_group ON chores (group_id) WHERE is_active;
ALTER TABLE chores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chores FROM PUBLIC, anon, authenticated;
GRANT SELECT ON chores TO authenticated;
CREATE POLICY chores_select ON chores FOR SELECT TO authenticated
  USING (group_id IN (SELECT get_my_group_ids()));

-- ── Turns ────────────────────────────────────────────────────────────────
CREATE TABLE chore_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  chore_id uuid NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
  term_id uuid REFERENCES terms(id) ON DELETE SET NULL,
  -- people sharing one turn of a chore share a slot
  slot_id uuid NOT NULL,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  -- with a window: cannot be marked before opens_at, and is a miss at due_at.
  -- without: due_at is a deadline; late is allowed until a manager marks it
  -- missed or it closes for good at closes_at.
  opens_at timestamptz,
  due_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  -- rules copied from the chore when the turn was made
  requires_photo boolean NOT NULL,
  needs_check boolean NOT NULL,
  penalty_cents integer NOT NULL,
  reward_cents integer NOT NULL,
  penalty_tenths integer NOT NULL,
  reward_tenths integer NOT NULL,
  status text NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'waiting', 'done', 'sent_back', 'missed')),
  done_at timestamptz,
  done_note text CHECK (done_note IS NULL OR length(done_note) <= 500),
  checked_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  checked_at timestamptz,
  sent_back_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  sent_back_at timestamptz,
  sent_back_reason text CHECK (sent_back_reason IS NULL OR length(sent_back_reason) <= 500),
  -- the new deadline given when it was sent back
  fix_by timestamptz,
  missed_at timestamptz,
  -- NULL when the app recorded the miss on its own
  missed_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  excused_at timestamptz,
  excused_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  excuse_reason text CHECK (excuse_reason IS NULL OR length(excuse_reason) <= 500),
  created_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chore_turns_times CHECK (
    (opens_at IS NULL OR opens_at < due_at) AND closes_at >= due_at
  ),
  UNIQUE (slot_id, person_id)
);
CREATE INDEX chore_turns_group_due ON chore_turns (group_id, due_at);
CREATE INDEX chore_turns_person ON chore_turns (person_id, due_at);
ALTER TABLE chore_turns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chore_turns FROM PUBLIC, anon, authenticated;
GRANT SELECT ON chore_turns TO authenticated;
CREATE POLICY chore_turns_select ON chore_turns FOR SELECT TO authenticated
  USING (
    person_id = (SELECT get_my_person_id())
    OR group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- ── Helpers (internal) ───────────────────────────────────────────────────
CREATE FUNCTION chores_i_manage(p_group_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_group_id IN (SELECT get_my_module_admin_group_ids('house_manager'));
$$;
REVOKE ALL ON FUNCTION chores_i_manage(uuid) FROM PUBLIC, anon, authenticated;

-- The term a date falls in, else the active one.
CREATE FUNCTION chore_term_for(p_group_id uuid, p_at timestamptz) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM terms
   WHERE group_id = p_group_id
   ORDER BY (p_at::date BETWEEN starts_on AND ends_on) DESC, (status = 'active') DESC, starts_on DESC
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION chore_term_for(uuid, timestamptz) FROM PUBLIC, anon, authenticated;

-- ── Recording misses ─────────────────────────────────────────────────────
-- Nothing runs on a clock, so misses are recorded the next time anyone in
-- the group looks. The time written is when the turn actually ran out,
-- not when it was noticed. A turn waiting for a check is never a miss.
CREATE FUNCTION settle_chore_turns(p_group_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN 0;
  END IF;
  UPDATE chore_turns t SET
    status = 'missed',
    missed_by = NULL,
    missed_at = CASE
      WHEN t.status = 'sent_back' THEN t.fix_by
      WHEN t.opens_at IS NOT NULL THEN t.due_at
      ELSE t.closes_at
    END
  WHERE t.group_id = p_group_id
    AND (
      -- sent back, and the extra time has run out
      (t.status = 'sent_back' AND t.fix_by <= now())
      -- a window that closed with nothing done
      OR (t.status = 'todo' AND t.opens_at IS NOT NULL AND t.due_at <= now())
      -- any turn past its final closing time
      OR (t.status = 'todo' AND t.closes_at <= now())
    );
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION settle_chore_turns(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION settle_chore_turns(uuid) TO authenticated;

-- ── House managers: rules, chores, turns ─────────────────────────────────
CREATE FUNCTION save_chore_settings(
  p_group_id uuid, p_consequence text, p_open_missed boolean, p_claim_minutes integer, p_swap_mode text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT chores_i_manage(p_group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can change the chore rules';
  END IF;
  INSERT INTO chore_settings (group_id, consequence, open_missed, claim_minutes, swap_mode, updated_by)
  VALUES (p_group_id, p_consequence, p_open_missed, p_claim_minutes, p_swap_mode, get_my_person_id())
  ON CONFLICT (group_id) DO UPDATE SET
    consequence = EXCLUDED.consequence, open_missed = EXCLUDED.open_missed,
    claim_minutes = EXCLUDED.claim_minutes, swap_mode = EXCLUDED.swap_mode,
    updated_by = EXCLUDED.updated_by, updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION save_chore_settings(uuid, text, boolean, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_chore_settings(uuid, text, boolean, integer, text) TO authenticated;

CREATE FUNCTION save_chore(
  p_group_id uuid, p_chore_id uuid, p_name text, p_checklist text[],
  p_requires_photo boolean, p_needs_check boolean,
  p_penalty_cents integer, p_reward_cents integer,
  p_penalty_tenths integer, p_reward_tenths integer, p_is_active boolean
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  IF NOT chores_i_manage(p_group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can set up chores';
  END IF;
  IF (p_reward_cents > 0 AND p_reward_cents >= p_penalty_cents)
     OR (p_reward_tenths > 0 AND p_reward_tenths >= p_penalty_tenths) THEN
    RAISE EXCEPTION 'The reward for picking up a chore must be smaller than the penalty for missing it';
  END IF;
  IF p_chore_id IS NULL THEN
    INSERT INTO chores (group_id, name, checklist, requires_photo, needs_check,
                        penalty_cents, reward_cents, penalty_tenths, reward_tenths, is_active, created_by)
    VALUES (p_group_id, btrim(p_name), COALESCE(p_checklist, '{}'), p_requires_photo, p_needs_check,
            p_penalty_cents, p_reward_cents, p_penalty_tenths, p_reward_tenths, p_is_active, get_my_person_id())
    RETURNING id INTO v_id;
  ELSE
    UPDATE chores SET
      name = btrim(p_name), checklist = COALESCE(p_checklist, '{}'),
      requires_photo = p_requires_photo, needs_check = p_needs_check,
      penalty_cents = p_penalty_cents, reward_cents = p_reward_cents,
      penalty_tenths = p_penalty_tenths, reward_tenths = p_reward_tenths,
      is_active = p_is_active, updated_at = now()
    WHERE id = p_chore_id AND group_id = p_group_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Chore not found in this group';
    END IF;
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION save_chore(uuid, uuid, text, text[], boolean, boolean, integer, integer, integer, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_chore(uuid, uuid, text, text[], boolean, boolean, integer, integer, integer, integer, boolean) TO authenticated;

-- One turn of a chore for one or more people. Each person gets their own
-- row in a shared slot. Everyone named must be a current member.
CREATE FUNCTION add_chore_turn(
  p_chore_id uuid, p_person_ids uuid[], p_opens_at timestamptz, p_due_at timestamptz, p_closes_at timestamptz
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  c chores%ROWTYPE;
  v_slot uuid := gen_random_uuid();
  v_people uuid[];
BEGIN
  SELECT * INTO c FROM chores WHERE id = p_chore_id;
  IF NOT FOUND OR NOT chores_i_manage(c.group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can give out chores';
  END IF;
  IF NOT c.is_active THEN
    RAISE EXCEPTION 'This chore has been retired';
  END IF;
  SELECT array_agg(DISTINCT x) INTO v_people FROM unnest(p_person_ids) x;
  IF v_people IS NULL OR array_length(v_people, 1) > 20 THEN
    RAISE EXCEPTION 'Choose between 1 and 20 people';
  END IF;
  IF p_due_at <= now() THEN
    RAISE EXCEPTION 'The deadline has to be in the future';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_people) x
    WHERE NOT EXISTS (
      SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
      WHERE gm.group_id = c.group_id AND gm.person_id = x AND gm.ended_at IS NULL AND sd.slug <> 'expelled')
  ) THEN
    RAISE EXCEPTION 'Everyone given a chore has to be a current member of this group';
  END IF;
  INSERT INTO chore_turns (group_id, chore_id, term_id, slot_id, person_id, opens_at, due_at, closes_at,
                           requires_photo, needs_check, penalty_cents, reward_cents, penalty_tenths, reward_tenths, created_by)
  SELECT c.group_id, c.id, chore_term_for(c.group_id, p_due_at), v_slot, x, p_opens_at, p_due_at,
         -- with no closing time given: a window closes with its deadline; a
         -- plain deadline leaves a week to do it late
         COALESCE(p_closes_at, CASE WHEN p_opens_at IS NULL THEN p_due_at + interval '7 days' ELSE p_due_at END),
         c.requires_photo, c.needs_check, c.penalty_cents, c.reward_cents, c.penalty_tenths, c.reward_tenths,
         get_my_person_id()
  FROM unnest(v_people) x;
  RETURN v_slot;
END;
$$;
REVOKE ALL ON FUNCTION add_chore_turn(uuid, uuid[], timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION add_chore_turn(uuid, uuid[], timestamptz, timestamptz, timestamptz) TO authenticated;

-- Take a turn away. Only one nobody has acted on.
CREATE FUNCTION remove_chore_turn(p_turn_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  DELETE FROM chore_turns t
   WHERE t.id = p_turn_id AND t.status = 'todo' AND chores_i_manage(t.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can remove a turn, and only before anything has been done on it';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION remove_chore_turn(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION remove_chore_turn(uuid) TO authenticated;

-- ── The person whose turn it is ──────────────────────────────────────────
CREATE FUNCTION mark_chore_done(p_turn_id uuid, p_note text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t chore_turns%ROWTYPE;
  v_status text;
BEGIN
  SELECT * INTO t FROM chore_turns WHERE id = p_turn_id FOR UPDATE;
  IF NOT FOUND OR t.person_id IS DISTINCT FROM get_my_person_id() THEN
    RAISE EXCEPTION 'This is not your turn';
  END IF;
  PERFORM settle_chore_turns(t.group_id);
  SELECT * INTO t FROM chore_turns WHERE id = p_turn_id;
  IF t.status NOT IN ('todo', 'sent_back') THEN
    RAISE EXCEPTION 'This turn can no longer be marked done';
  END IF;
  IF t.opens_at IS NOT NULL AND now() < t.opens_at THEN
    RAISE EXCEPTION 'This chore is not open yet';
  END IF;
  IF t.requires_photo THEN
    -- photos arrive in Phase 29.3; until then such a chore cannot be marked here
    RAISE EXCEPTION 'This chore needs a photo taken in the app';
  END IF;
  v_status := CASE WHEN t.needs_check THEN 'waiting' ELSE 'done' END;
  UPDATE chore_turns SET status = v_status, done_at = now(), done_note = NULLIF(btrim(p_note), '')
   WHERE id = p_turn_id;
  RETURN v_status;
END;
$$;
REVOKE ALL ON FUNCTION mark_chore_done(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mark_chore_done(uuid, text) TO authenticated;

-- Undo, until a house manager has checked it (or, with no check, until it closes).
CREATE FUNCTION undo_chore_done(p_turn_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_turns t SET
    status = CASE WHEN t.sent_back_at IS NOT NULL AND t.fix_by > now() THEN 'sent_back' ELSE 'todo' END,
    done_at = NULL, done_note = NULL
  WHERE t.id = p_turn_id AND t.person_id = get_my_person_id()
    AND (t.status = 'waiting' OR (t.status = 'done' AND t.checked_at IS NULL AND t.closes_at > now()));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'This can no longer be undone';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION undo_chore_done(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION undo_chore_done(uuid) TO authenticated;

-- ── House managers: checking ─────────────────────────────────────────────
CREATE FUNCTION check_chore(p_turn_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_turns t SET status = 'done', checked_by = get_my_person_id(), checked_at = now()
   WHERE t.id = p_turn_id AND t.status = 'waiting' AND chores_i_manage(t.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can check a chore, and only one that is waiting';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION check_chore(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION check_chore(uuid) TO authenticated;

-- Sent back with a reason and extra time. Not a miss, even past the deadline.
CREATE FUNCTION send_chore_back(p_turn_id uuid, p_reason text, p_fix_by timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  IF NULLIF(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Say what needs fixing';
  END IF;
  IF p_fix_by IS NULL OR p_fix_by <= now() THEN
    RAISE EXCEPTION 'The new deadline has to be in the future';
  END IF;
  UPDATE chore_turns t SET
    status = 'sent_back', sent_back_by = get_my_person_id(), sent_back_at = now(),
    sent_back_reason = btrim(p_reason), fix_by = p_fix_by,
    closes_at = GREATEST(t.closes_at, p_fix_by)
  WHERE t.id = p_turn_id AND t.status = 'waiting' AND chores_i_manage(t.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can send a chore back, and only one that is waiting';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION send_chore_back(uuid, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION send_chore_back(uuid, text, timestamptz) TO authenticated;

-- A chore with no time window does not become a miss on its own until it
-- closes for good; a house manager can call it once the deadline has passed.
CREATE FUNCTION mark_chore_missed(p_turn_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_turns t SET status = 'missed', missed_at = now(), missed_by = get_my_person_id()
   WHERE t.id = p_turn_id AND t.status = 'todo' AND t.due_at <= now() AND chores_i_manage(t.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can mark a chore missed, and only after its deadline';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION mark_chore_missed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mark_chore_missed(uuid) TO authenticated;

-- Excusing a miss takes its penalty off the tally. A reason is recorded.
-- Passing no reason takes the excuse away again.
CREATE FUNCTION excuse_chore(p_turn_id uuid, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
  v_reason text := NULLIF(btrim(p_reason), '');
BEGIN
  UPDATE chore_turns t SET
    excused_at = CASE WHEN v_reason IS NULL THEN NULL ELSE now() END,
    excused_by = CASE WHEN v_reason IS NULL THEN NULL ELSE get_my_person_id() END,
    excuse_reason = v_reason
  WHERE t.id = p_turn_id AND t.status = 'missed' AND chores_i_manage(t.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager or group admin can excuse a missed chore';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION excuse_chore(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION excuse_chore(uuid, text) TO authenticated;

-- ── The term tally ───────────────────────────────────────────────────────
-- Per person: turns done, misses that count, and what they add up to.
-- Managers get everyone; anyone else gets only their own line.
CREATE FUNCTION chore_tally(p_group_id uuid, p_term_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_all boolean := chores_i_manage(p_group_id);
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) AND NOT v_all THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(row ORDER BY row ->> 'full_name')
    FROM (
      SELECT jsonb_build_object(
        'person_id', t.person_id,
        'full_name', p.full_name,
        'done', count(*) FILTER (WHERE t.status = 'done'),
        'missed', count(*) FILTER (WHERE t.status = 'missed' AND t.excused_at IS NULL),
        'excused', count(*) FILTER (WHERE t.status = 'missed' AND t.excused_at IS NOT NULL),
        'cents', -COALESCE(sum(t.penalty_cents) FILTER (WHERE t.status = 'missed' AND t.excused_at IS NULL), 0),
        'tenths', -COALESCE(sum(t.penalty_tenths) FILTER (WHERE t.status = 'missed' AND t.excused_at IS NULL), 0)
      ) AS row
      FROM chore_turns t JOIN persons p ON p.id = t.person_id
      WHERE t.group_id = p_group_id
        AND t.term_id IS NOT DISTINCT FROM p_term_id
        AND (v_all OR t.person_id = get_my_person_id())
      GROUP BY t.person_id, p.full_name
    ) rows
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION chore_tally(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_tally(uuid, uuid) TO authenticated;

-- Who shares my turns: names only, for "with Dev P.". A turn itself stays
-- private to its person and the house managers.
CREATE FUNCTION chore_slot_partners(p_slot_ids uuid[]) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('slot_id', t.slot_id, 'full_name', p.full_name)), '[]'::jsonb)
  FROM chore_turns t JOIN persons p ON p.id = t.person_id
  WHERE t.slot_id = ANY (p_slot_ids)
    AND t.person_id <> get_my_person_id()
    AND t.slot_id IN (SELECT slot_id FROM chore_turns WHERE person_id = get_my_person_id());
$$;
REVOKE ALL ON FUNCTION chore_slot_partners(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_slot_partners(uuid[]) TO authenticated;
