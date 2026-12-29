-- Phase 29.4: repeating chores and the rotation.
--
-- A chore can have a schedule: the days of the week it falls on, the time
-- it is due, an optional window, how many people do it each time, and the
-- list of people it rotates through. The app fills in turns two weeks
-- ahead, taking the next people on the list each time, so nobody gets the
-- same chore twice before everyone on its list has had it once.
--
-- Trash: the house enters its pickup days (from its vendor, by hand). A
-- chore set to follow them falls on the day before each pickup.
--
-- Nothing runs on a clock: turns are filled in when anyone in the group
-- opens the Chores page (fill_chore_turns), the same way misses are
-- recorded. A chore with no schedule is still given out by hand.

ALTER TABLE chore_settings
  -- 0 = Sunday … 6 = Saturday
  ADD COLUMN pickup_days smallint[] NOT NULL DEFAULT '{}'
    CHECK (pickup_days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]);

ALTER TABLE chores
  ADD COLUMN repeat_days smallint[] NOT NULL DEFAULT '{}'
    CHECK (repeat_days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  -- falls on the day before each of the house's pickup days instead
  ADD COLUMN follows_pickup boolean NOT NULL DEFAULT false,
  -- chapter time
  ADD COLUMN due_time time NOT NULL DEFAULT '21:00',
  -- with a window: opens at this time; a due time at or before it means
  -- the window runs past midnight into the next day
  ADD COLUMN window_start time,
  -- closes for good this many hours after it is due (NULL: the usual rule)
  ADD COLUMN close_hours integer CHECK (close_hours IS NULL OR close_hours BETWEEN 0 AND 336),
  ADD COLUMN people_per_turn integer NOT NULL DEFAULT 1 CHECK (people_per_turn BETWEEN 1 AND 10),
  -- true: take the next people on the list each time; false: everyone on
  -- the list, every time
  ADD COLUMN rotate boolean NOT NULL DEFAULT true,
  ADD COLUMN rotation uuid[] NOT NULL DEFAULT '{}',
  -- how many people the rotation has handed out so far
  ADD COLUMN rotation_next integer NOT NULL DEFAULT 0,
  -- turns exist up to and including this chapter-local date
  ADD COLUMN planned_through date;

-- the chapter-local date a scheduled turn belongs to; NULL when given by hand
ALTER TABLE chore_turns ADD COLUMN planned_for date;
CREATE INDEX chore_turns_planned ON chore_turns (chore_id, planned_for) WHERE planned_for IS NOT NULL;

CREATE FUNCTION chore_zone(p_group_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_zone text;
BEGIN
  SELECT settings -> 'general' ->> 'time_zone' INTO v_zone FROM groups WHERE id = p_group_id;
  IF v_zone IS NULL OR v_zone = '' OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_zone) THEN
    RETURN 'America/New_York';
  END IF;
  RETURN v_zone;
END;
$$;
REVOKE ALL ON FUNCTION chore_zone(uuid) FROM PUBLIC, anon, authenticated;

-- Throw away the turns the app filled in for a chore that are still ahead
-- and untouched, put those people back in the queue, and mark the chore to
-- be filled in again from today. Turns given by hand, and any turn already
-- acted on, open or due, are left alone.
CREATE FUNCTION chore_replan(p_chore_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_removed integer;
BEGIN
  DELETE FROM chore_turns t
   WHERE t.chore_id = p_chore_id AND t.planned_for IS NOT NULL AND t.status = 'todo'
     AND COALESCE(t.opens_at, t.due_at) > now();
  GET DIAGNOSTICS v_removed = ROW_COUNT;
  UPDATE chores c SET
    rotation_next = GREATEST(0, CASE WHEN c.rotate THEN c.rotation_next - v_removed ELSE c.rotation_next END),
    planned_through = group_today(c.group_id) - 1
  WHERE c.id = p_chore_id;
END;
$$;
REVOKE ALL ON FUNCTION chore_replan(uuid) FROM PUBLIC, anon, authenticated;

-- ── House rules, now with the pickup days ────────────────────────────────
DROP FUNCTION save_chore_settings(uuid, text, boolean, integer, text);
CREATE FUNCTION save_chore_settings(
  p_group_id uuid, p_consequence text, p_open_missed boolean, p_claim_minutes integer,
  p_swap_mode text, p_pickup_days smallint[]
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_days smallint[] := COALESCE((SELECT array_agg(DISTINCT d ORDER BY d) FROM unnest(p_pickup_days) d), '{}');
  v_before smallint[];
BEGIN
  IF NOT chores_i_manage(p_group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can change the chore rules';
  END IF;
  SELECT pickup_days INTO v_before FROM chore_settings WHERE group_id = p_group_id;
  v_before := COALESCE(v_before, '{}');
  INSERT INTO chore_settings (group_id, consequence, open_missed, claim_minutes, swap_mode, pickup_days, updated_by)
  VALUES (p_group_id, p_consequence, p_open_missed, p_claim_minutes, p_swap_mode, v_days, get_my_person_id())
  ON CONFLICT (group_id) DO UPDATE SET
    consequence = EXCLUDED.consequence, open_missed = EXCLUDED.open_missed,
    claim_minutes = EXCLUDED.claim_minutes, swap_mode = EXCLUDED.swap_mode,
    pickup_days = EXCLUDED.pickup_days,
    updated_by = EXCLUDED.updated_by, updated_at = now();
  -- chores that follow the pickup days move with them
  IF v_days IS DISTINCT FROM v_before THEN
    PERFORM chore_replan(id) FROM chores WHERE group_id = p_group_id AND follows_pickup;
    PERFORM fill_chore_turns(p_group_id);
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION save_chore_settings(uuid, text, boolean, integer, text, smallint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_chore_settings(uuid, text, boolean, integer, text, smallint[]) TO authenticated;

-- ── A chore's schedule ───────────────────────────────────────────────────
-- Saving it throws away the turns the app had filled in that are still
-- ahead and untouched, and fills in again from today under the new
-- schedule. Turns given out by hand, and any turn already acted on or
-- already due, are left alone.
CREATE FUNCTION save_chore_schedule(
  p_chore_id uuid, p_repeat_days smallint[], p_follows_pickup boolean, p_due_time time,
  p_window_start time, p_close_hours integer, p_people_per_turn integer, p_rotate boolean, p_rotation uuid[]
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  c chores%ROWTYPE;
  v_days smallint[] := COALESCE((SELECT array_agg(DISTINCT d ORDER BY d) FROM unnest(p_repeat_days) d), '{}');
  v_people uuid[] := '{}';
  x uuid;
BEGIN
  SELECT * INTO c FROM chores WHERE id = p_chore_id FOR UPDATE;
  IF NOT FOUND OR NOT chores_i_manage(c.group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can set a chore''s schedule';
  END IF;
  -- keep the order given, drop repeats
  FOREACH x IN ARRAY COALESCE(p_rotation, '{}') LOOP
    IF NOT x = ANY (v_people) THEN v_people := v_people || x; END IF;
  END LOOP;
  IF COALESCE(array_length(v_people, 1), 0) > 200 THEN
    RAISE EXCEPTION 'That is too many people for one chore';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_people) y
    WHERE NOT EXISTS (
      SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
      WHERE gm.group_id = c.group_id AND gm.person_id = y AND gm.ended_at IS NULL AND sd.slug <> 'expelled')
  ) THEN
    RAISE EXCEPTION 'Everyone on a chore''s list has to be a current member of this group';
  END IF;
  IF (COALESCE(array_length(v_days, 1), 0) > 0 OR p_follows_pickup) AND COALESCE(array_length(v_people, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Choose who does this chore';
  END IF;

  -- under the old schedule's rules, before they change
  PERFORM chore_replan(p_chore_id);
  UPDATE chores SET
    repeat_days = CASE WHEN p_follows_pickup THEN '{}' ELSE v_days END,
    follows_pickup = p_follows_pickup,
    due_time = p_due_time, window_start = p_window_start, close_hours = p_close_hours,
    people_per_turn = p_people_per_turn, rotate = p_rotate, rotation = v_people,
    updated_at = now()
  WHERE id = p_chore_id;
  PERFORM fill_chore_turns(c.group_id);
END;
$$;

-- ── Filling in turns ─────────────────────────────────────────────────────
-- Two weeks ahead, for every chore with a schedule. Safe to call as often
-- as you like: each chore remembers how far it has been filled in.
CREATE FUNCTION fill_chore_turns(p_group_id uuid) RETURNS integer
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
  IF p_group_id NOT IN (SELECT get_my_group_ids()) AND NOT chores_i_manage(p_group_id) THEN
    RETURN 0;
  END IF;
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
REVOKE ALL ON FUNCTION fill_chore_turns(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION fill_chore_turns(uuid) TO authenticated;
REVOKE ALL ON FUNCTION save_chore_schedule(uuid, smallint[], boolean, time, time, integer, integer, boolean, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_chore_schedule(uuid, smallint[], boolean, time, time, integer, integer, boolean, uuid[]) TO authenticated;
