-- Phase 29.6: chore reminders and notices.
--
-- Until now misses were recorded and coming turns filled in only when
-- someone opened the Chores page. This adds a timer entry point for the
-- server (run_chore_timer) that does both for every group and says which
-- reminders and notices are due. Each is sent once: the turn remembers.

ALTER TABLE chore_turns
  ADD COLUMN coming_told_at timestamptz,  -- the heads-up the day it is due
  ADD COLUMN open_told_at timestamptz,    -- "open now" / "due soon"
  ADD COLUMN miss_told_at timestamptz,    -- the person was told of the miss
  ADD COLUMN grabs_told_at timestamptz;   -- the group was told it is on offer

-- ── The page's two jobs, without the "are you a member" check ────────────
-- Same bodies as before; internal, for the member-facing wrappers below
-- and for the timer.
CREATE FUNCTION chore_settle_core(p_group_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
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
REVOKE ALL ON FUNCTION chore_settle_core(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION chore_fill_core(p_group_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  c chores%ROWTYPE;
  v_zone text := chore_zone(p_group_id);
  v_today date := (now() AT TIME ZONE chore_zone(p_group_id))::date;
  v_until date;
  v_pickup smallint[];
  v_days smallint[];
  v_people uuid[];
  v_n integer;
  v_take integer;
  v_next integer;
  d date;
  v_due timestamptz;
  v_opens timestamptz;
  v_slot uuid;
  v_made integer := 0;
  i integer;
BEGIN
  v_until := v_today + 14;
  SELECT pickup_days INTO v_pickup FROM chore_settings WHERE group_id = p_group_id;
  FOR c IN
    SELECT * FROM chores
     WHERE group_id = p_group_id AND is_active
       AND (follows_pickup OR repeat_days <> '{}')
       AND COALESCE(planned_through, v_today - 1) < v_until
     ORDER BY id
     FOR UPDATE
  LOOP
    -- the day before each pickup day, or the chore's own days
    IF c.follows_pickup THEN
      SELECT COALESCE(array_agg(((p + 6) % 7)::smallint), '{}') INTO v_days FROM unnest(COALESCE(v_pickup, '{}')) p;
    ELSE
      v_days := c.repeat_days;
    END IF;
    -- people still in the group, in list order
    SELECT COALESCE(array_agg(r.x ORDER BY r.ord), '{}') INTO v_people
      FROM unnest(c.rotation) WITH ORDINALITY r(x, ord)
     WHERE EXISTS (
       SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
       WHERE gm.group_id = p_group_id AND gm.person_id = r.x AND gm.ended_at IS NULL AND sd.slug <> 'expelled');
    v_n := COALESCE(array_length(v_people, 1), 0);
    v_next := c.rotation_next;
    IF v_n > 0 AND COALESCE(array_length(v_days, 1), 0) > 0 THEN
      v_take := CASE WHEN c.rotate THEN LEAST(c.people_per_turn, v_n) ELSE v_n END;
      FOR d IN SELECT g::date FROM generate_series(GREATEST(COALESCE(c.planned_through, v_today - 1) + 1, v_today), v_until, interval '1 day') g
      LOOP
        CONTINUE WHEN NOT (extract(dow FROM d)::smallint = ANY (v_days));
        CONTINUE WHEN EXISTS (SELECT 1 FROM chore_turns WHERE chore_id = c.id AND planned_for = d);
        v_opens := CASE WHEN c.window_start IS NULL THEN NULL ELSE (d + c.window_start) AT TIME ZONE v_zone END;
        v_due := (CASE WHEN c.window_start IS NOT NULL AND c.due_time <= c.window_start THEN d + 1 ELSE d END + c.due_time) AT TIME ZONE v_zone;
        CONTINUE WHEN v_due <= now();
        v_slot := gen_random_uuid();
        FOR i IN 0 .. v_take - 1 LOOP
          INSERT INTO chore_turns (group_id, chore_id, term_id, slot_id, person_id, planned_for, opens_at, due_at, closes_at,
                                   requires_photo, needs_check, penalty_cents, reward_cents, penalty_tenths, reward_tenths)
          VALUES (p_group_id, c.id, chore_term_for(p_group_id, v_due), v_slot,
                  v_people[1 + ((CASE WHEN c.rotate THEN v_next ELSE 0 END + i) % v_n)],
                  d, v_opens, v_due,
                  CASE WHEN c.close_hours IS NOT NULL THEN v_due + make_interval(hours => c.close_hours)
                       WHEN v_opens IS NULL THEN v_due + interval '7 days' ELSE v_due END,
                  c.requires_photo, c.needs_check, c.penalty_cents, c.reward_cents, c.penalty_tenths, c.reward_tenths);
          v_made := v_made + 1;
        END LOOP;
        IF c.rotate THEN v_next := v_next + v_take; END IF;
      END LOOP;
    END IF;
    UPDATE chores SET planned_through = v_until, rotation_next = v_next WHERE id = c.id;
  END LOOP;
  RETURN v_made;
END;
$$;
REVOKE ALL ON FUNCTION chore_fill_core(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION settle_chore_turns(p_group_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN 0;
  END IF;
  RETURN chore_settle_core(p_group_id);
END;
$$;

CREATE OR REPLACE FUNCTION fill_chore_turns(p_group_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) AND NOT chores_i_manage(p_group_id) THEN
    RETURN 0;
  END IF;
  RETURN chore_fill_core(p_group_id);
END;
$$;

-- ── The timer ────────────────────────────────────────────────────────────
-- For the server only. Records misses and fills in turns for every group
-- that uses chores, then returns one row per notice to send:
--   coming  — the person's turn opens or is due within the next 24 hours
--             and is not yet at the "open" point (only on the once-a-day
--             run, p_daily)
--   open    — a windowed turn has opened; a plain one is due within 3 hours
--   missed  — the app recorded a miss (a miss marked by hand is told then)
--   grabs   — a missed chore is on offer; one row per other current member
CREATE FUNCTION run_chore_timer(p_daily boolean)
RETURNS TABLE (kind text, group_id uuid, person_id uuid, turn_id uuid, chore_name text,
               opens_at timestamptz, due_at timestamptz, closes_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  g uuid;
BEGIN
  FOR g IN SELECT DISTINCT c.group_id FROM chores c LOOP
    PERFORM chore_settle_core(g);
    PERFORM chore_fill_core(g);
  END LOOP;

  IF p_daily THEN
    RETURN QUERY
    WITH told AS (
      UPDATE chore_turns t SET coming_told_at = now()
       WHERE t.status = 'todo' AND t.coming_told_at IS NULL AND t.open_told_at IS NULL
         AND COALESCE(t.opens_at, t.due_at - interval '3 hours') > now()
         AND COALESCE(t.opens_at, t.due_at) <= now() + interval '24 hours'
      RETURNING t.*)
    SELECT 'coming', x.group_id, x.person_id, x.id, c.name, x.opens_at, x.due_at, x.closes_at
      FROM told x JOIN chores c ON c.id = x.chore_id;
  END IF;

  RETURN QUERY
  WITH told AS (
    UPDATE chore_turns t SET open_told_at = now()
     WHERE t.status = 'todo' AND t.open_told_at IS NULL AND t.due_at > now()
       AND COALESCE(t.opens_at, t.due_at - interval '3 hours') <= now()
    RETURNING t.*)
  SELECT 'open', x.group_id, x.person_id, x.id, c.name, x.opens_at, x.due_at, x.closes_at
    FROM told x JOIN chores c ON c.id = x.chore_id;

  RETURN QUERY
  WITH told AS (
    UPDATE chore_turns t SET miss_told_at = now()
     WHERE t.status = 'missed' AND t.miss_told_at IS NULL AND t.missed_by IS NULL
       AND t.missed_at > now() - interval '3 days'
    RETURNING t.*)
  SELECT 'missed', x.group_id, x.person_id, x.id, c.name, x.opens_at, x.due_at, x.closes_at
    FROM told x JOIN chores c ON c.id = x.chore_id;

  RETURN QUERY
  WITH told AS (
    UPDATE chore_turns t SET grabs_told_at = now()
      FROM chore_settings s
     WHERE s.group_id = t.group_id AND s.open_missed
       AND t.status = 'missed' AND t.grabs_told_at IS NULL AND t.closes_at > now()
       AND NOT EXISTS (SELECT 1 FROM chore_pickups p WHERE p.turn_id = t.id
                        AND (p.status IN ('waiting', 'done') OR (p.status = 'claimed' AND p.expires_at > now())))
    RETURNING t.*)
  SELECT DISTINCT 'grabs', x.group_id, gm.person_id, x.id, c.name, x.opens_at, x.due_at, x.closes_at
    FROM told x
    JOIN chores c ON c.id = x.chore_id
    JOIN group_memberships gm ON gm.group_id = x.group_id AND gm.ended_at IS NULL
    JOIN status_definitions sd ON sd.id = gm.status_id AND sd.slug <> 'expelled'
   WHERE gm.person_id <> x.person_id;
END;
$$;
REVOKE ALL ON FUNCTION run_chore_timer(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION run_chore_timer(boolean) TO service_role;

-- A miss marked by hand is told at once by the app, so the timer skips it;
-- nothing else to change there (missed_by is set).

-- ── What a swap notice needs to say ──────────────────────────────────────
-- For the two brothers and house managers only.
CREATE FUNCTION chore_swap_brief(p_swap_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'group_id', s.group_id, 'status', s.status, 'chore_name', c.name,
    'from_person_id', s.from_person_id, 'to_person_id', s.to_person_id,
    'from_name', fp.full_name, 'to_name', tp.full_name)
  FROM chore_swaps s
  JOIN chore_turns a ON a.id = s.from_turn_id
  JOIN chores c ON c.id = a.chore_id
  JOIN persons fp ON fp.id = s.from_person_id
  JOIN persons tp ON tp.id = s.to_person_id
  WHERE s.id = p_swap_id
    AND (get_my_person_id() IN (s.from_person_id, s.to_person_id) OR chores_i_manage(s.group_id));
$$;
REVOKE ALL ON FUNCTION chore_swap_brief(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_swap_brief(uuid) TO authenticated;
