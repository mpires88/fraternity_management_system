-- Phase 29.2: a missed chore opens to anyone in the group.
--
-- Rules (docs/PLAN.md, 2026-12-12 parts 4-6 and 2026-12-28):
--  * A house setting (chore_settings.open_missed). When on, a missed turn
--    is offered to every member of the group, the person who missed it
--    included, until the turn closes for good (chore_turns.closes_at).
--  * Whoever takes it has a set time (claim_minutes, default 60) to mark
--    it done. Nobody else can take it meanwhile. If the time runs out, or
--    they give it back, it returns to the group and that person cannot
--    take the same chore again. They lose nothing.
--  * A finished pick-up earns the chore's reward, which is always smaller
--    than the penalty. The original miss still counts.
--  * A chore waiting for a check, or sent back, is never offered: only a
--    recorded miss is.
--  * The offer does not say whose chore it was.

CREATE TABLE chore_pickups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turn_id uuid NOT NULL REFERENCES chore_turns(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  -- finish by this time, or it goes back to the group
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'claimed'
    CHECK (status IN ('claimed', 'waiting', 'done', 'lapsed', 'given_back', 'refused')),
  done_at timestamptz,
  done_note text CHECK (done_note IS NULL OR length(done_note) <= 500),
  checked_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  checked_at timestamptz,
  refused_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  refused_at timestamptz,
  refuse_reason text CHECK (refuse_reason IS NULL OR length(refuse_reason) <= 500),
  -- one try per person per chore: this is what stops a second claim
  UNIQUE (turn_id, person_id)
);
-- one person holds, or has finished, a chore at a time
CREATE UNIQUE INDEX chore_pickups_one_live ON chore_pickups (turn_id)
  WHERE status IN ('claimed', 'waiting', 'done');
CREATE INDEX chore_pickups_person ON chore_pickups (person_id);
CREATE INDEX chore_pickups_group ON chore_pickups (group_id);
ALTER TABLE chore_pickups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chore_pickups FROM PUBLIC, anon, authenticated;
GRANT SELECT ON chore_pickups TO authenticated;
CREATE POLICY chore_pickups_select ON chore_pickups FOR SELECT TO authenticated
  USING (
    person_id = (SELECT get_my_person_id())
    OR group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- ── Recording misses, and claims that ran out ────────────────────────────
CREATE OR REPLACE FUNCTION settle_chore_turns(p_group_id uuid) RETURNS integer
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
      (t.status = 'sent_back' AND t.fix_by <= now())
      OR (t.status = 'todo' AND t.opens_at IS NOT NULL AND t.due_at <= now())
      OR (t.status = 'todo' AND t.closes_at <= now())
    );
  GET DIAGNOSTICS n = ROW_COUNT;
  -- a claim whose time ran out goes back to the group
  UPDATE chore_pickups SET status = 'lapsed'
   WHERE group_id = p_group_id AND status = 'claimed' AND expires_at <= now();
  RETURN n;
END;
$$;

-- ── What is up for grabs ─────────────────────────────────────────────────
-- For any member of the group. Says what the chore is and when it closes,
-- never whose it was or who has taken it. Also carries my own pick-ups
-- that are waiting for a check or were finished in the last two weeks.
-- state: open | mine | taken | barred (I had my try) | waiting | done
CREATE FUNCTION chores_up_for_grabs(p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_open boolean;
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN '[]'::jsonb;
  END IF;
  SELECT open_missed INTO v_open FROM chore_settings WHERE group_id = p_group_id;
  v_open := COALESCE(v_open, false);
  RETURN COALESCE((
    SELECT jsonb_agg(x.line ORDER BY x.closes_at, x.chore_name)
    FROM (
      SELECT t.closes_at, c.name AS chore_name, jsonb_build_object(
        'turn_id', t.id,
        'pickup_id', mine.id,
        'chore_name', c.name,
        'checklist', to_jsonb(c.checklist),
        'missed_at', t.missed_at,
        'closes_at', t.closes_at,
        'needs_check', t.needs_check,
        'requires_photo', t.requires_photo,
        'reward_cents', t.reward_cents,
        'reward_tenths', t.reward_tenths,
        'expires_at', COALESCE(live.expires_at, mine.expires_at),
        'state', CASE
          WHEN mine.status = 'done' THEN 'done'
          WHEN mine.status = 'waiting' THEN 'waiting'
          WHEN mine.status = 'claimed' AND mine.expires_at > now() THEN 'mine'
          WHEN live.id IS NOT NULL THEN 'taken'
          WHEN mine.id IS NOT NULL THEN 'barred'
          ELSE 'open'
        END
      ) AS line
      FROM chore_turns t
      JOIN chores c ON c.id = t.chore_id
      LEFT JOIN chore_pickups mine ON mine.turn_id = t.id AND mine.person_id = v_me
      LEFT JOIN chore_pickups live ON live.turn_id = t.id
        AND (live.status IN ('waiting', 'done') OR (live.status = 'claimed' AND live.expires_at > now()))
      WHERE t.group_id = p_group_id
        AND t.status = 'missed'
        AND (
          mine.status = 'waiting'
          OR (mine.status = 'done' AND mine.done_at > now() - interval '14 days')
          OR (mine.status = 'claimed' AND mine.expires_at > now())
          OR (v_open AND t.closes_at > now() AND (live.id IS NULL OR live.status = 'claimed'))
        )
    ) x
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION chores_up_for_grabs(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chores_up_for_grabs(uuid) TO authenticated;

-- ── Taking one ───────────────────────────────────────────────────────────
CREATE FUNCTION claim_chore(p_group_id uuid, p_turn_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t chore_turns%ROWTYPE;
  s chore_settings%ROWTYPE;
  v_me uuid := get_my_person_id();
  v_id uuid;
BEGIN
  IF v_me IS NULL OR p_group_id NOT IN (SELECT get_my_group_ids()) THEN
    RAISE EXCEPTION 'Only members of this group can take a chore';
  END IF;
  SELECT * INTO s FROM chore_settings WHERE group_id = p_group_id;
  IF NOT FOUND OR NOT s.open_missed THEN
    RAISE EXCEPTION 'This house does not open missed chores to the group';
  END IF;
  -- the lock makes two people tapping at once take turns
  SELECT * INTO t FROM chore_turns WHERE id = p_turn_id AND group_id = p_group_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That chore is not up for grabs';
  END IF;
  PERFORM settle_chore_turns(p_group_id);
  IF t.status <> 'missed' OR t.closes_at <= now() THEN
    RAISE EXCEPTION 'That chore is not up for grabs';
  END IF;
  IF EXISTS (SELECT 1 FROM chore_pickups WHERE turn_id = p_turn_id AND person_id = v_me) THEN
    RAISE EXCEPTION 'You have already had this chore once, so you cannot take it again';
  END IF;
  IF EXISTS (SELECT 1 FROM chore_pickups WHERE turn_id = p_turn_id AND status IN ('claimed', 'waiting', 'done')) THEN
    RAISE EXCEPTION 'Someone else has already taken it';
  END IF;
  INSERT INTO chore_pickups (turn_id, group_id, person_id, expires_at)
  VALUES (p_turn_id, p_group_id, v_me, LEAST(now() + make_interval(mins => s.claim_minutes), t.closes_at))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION claim_chore(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION claim_chore(uuid, uuid) TO authenticated;

-- Hand it back before the time is up. It counts as that person's one try.
CREATE FUNCTION give_back_chore(p_pickup_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_pickups SET status = 'given_back'
   WHERE id = p_pickup_id AND person_id = get_my_person_id() AND status = 'claimed';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'This chore is not yours to give back';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION give_back_chore(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION give_back_chore(uuid) TO authenticated;

CREATE FUNCTION mark_pickup_done(p_pickup_id uuid, p_note text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  k chore_pickups%ROWTYPE;
  t chore_turns%ROWTYPE;
  v_status text;
BEGIN
  SELECT * INTO k FROM chore_pickups WHERE id = p_pickup_id FOR UPDATE;
  IF NOT FOUND OR k.person_id IS DISTINCT FROM get_my_person_id() THEN
    RAISE EXCEPTION 'This chore is not yours';
  END IF;
  IF k.status <> 'claimed' OR k.expires_at <= now() THEN
    RAISE EXCEPTION 'Your time on this chore has run out, so it went back to the group';
  END IF;
  SELECT * INTO t FROM chore_turns WHERE id = k.turn_id;
  IF t.requires_photo THEN
    -- photos arrive in Phase 29.3
    RAISE EXCEPTION 'This chore needs a photo taken in the app';
  END IF;
  v_status := CASE WHEN t.needs_check THEN 'waiting' ELSE 'done' END;
  UPDATE chore_pickups SET status = v_status, done_at = now(), done_note = NULLIF(btrim(p_note), '')
   WHERE id = p_pickup_id;
  RETURN v_status;
END;
$$;
REVOKE ALL ON FUNCTION mark_pickup_done(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mark_pickup_done(uuid, text) TO authenticated;

-- ── House managers: checking a pick-up ───────────────────────────────────
CREATE FUNCTION check_pickup(p_pickup_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_pickups k SET status = 'done', checked_by = get_my_person_id(), checked_at = now()
   WHERE k.id = p_pickup_id AND k.status = 'waiting' AND chores_i_manage(k.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can check a chore, and only one that is waiting';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION check_pickup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION check_pickup(uuid) TO authenticated;

-- Not done properly: no reward, and the chore goes back to the group if
-- it has not closed. That person has had their try.
CREATE FUNCTION refuse_pickup(p_pickup_id uuid, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  IF NULLIF(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Say what was not done';
  END IF;
  UPDATE chore_pickups k SET
    status = 'refused', refused_by = get_my_person_id(), refused_at = now(), refuse_reason = btrim(p_reason)
  WHERE k.id = p_pickup_id AND k.status = 'waiting' AND chores_i_manage(k.group_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'Only a house manager can turn down a chore, and only one that is waiting';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION refuse_pickup(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION refuse_pickup(uuid, text) TO authenticated;

-- ── The term tally, now with pick-ups ────────────────────────────────────
CREATE OR REPLACE FUNCTION chore_tally(p_group_id uuid, p_term_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_all boolean := chores_i_manage(p_group_id);
  v_me uuid := get_my_person_id();
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) AND NOT v_all THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(line ORDER BY line ->> 'full_name')
    FROM (
      SELECT jsonb_build_object(
        'person_id', l.person_id,
        'full_name', p.full_name,
        'done', sum(l.done),
        'missed', sum(l.missed),
        'excused', sum(l.excused),
        'picked_up', sum(l.picked_up),
        'cents', sum(l.cents),
        'tenths', sum(l.tenths)
      ) AS line
      FROM (
        SELECT t.person_id,
               (t.status = 'done')::int AS done,
               (t.status = 'missed' AND t.excused_at IS NULL)::int AS missed,
               (t.status = 'missed' AND t.excused_at IS NOT NULL)::int AS excused,
               0 AS picked_up,
               CASE WHEN t.status = 'missed' AND t.excused_at IS NULL THEN -t.penalty_cents ELSE 0 END AS cents,
               CASE WHEN t.status = 'missed' AND t.excused_at IS NULL THEN -t.penalty_tenths ELSE 0 END AS tenths
        FROM chore_turns t
        WHERE t.group_id = p_group_id AND t.term_id IS NOT DISTINCT FROM p_term_id
        UNION ALL
        SELECT k.person_id, 0, 0, 0, 1, t.reward_cents, t.reward_tenths
        FROM chore_pickups k JOIN chore_turns t ON t.id = k.turn_id
        WHERE k.group_id = p_group_id AND k.status = 'done' AND t.term_id IS NOT DISTINCT FROM p_term_id
      ) l
      JOIN persons p ON p.id = l.person_id
      WHERE v_all OR l.person_id = v_me
      GROUP BY l.person_id, p.full_name
    ) x
  ), '[]'::jsonb);
END;
$$;
