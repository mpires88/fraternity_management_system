-- Phase 29.5: swapping turns.
--
-- Rules (docs/PLAN.md, 2026-12-12 part 2 and 2026-12-28): swapping is a
-- house setting (chore_settings.swap_mode):
--   off  — no swapping
--   ask  — a brother asks another; the other has to accept FIRST, and only
--          then does a house manager see it and say yes or no
--   free — it switches as soon as the other brother accepts
-- A swap trades two turns of the same chore: mine for yours. Until every
-- needed yes is in, each turn stays with the person it was given to.

CREATE TABLE chore_swaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  from_turn_id uuid NOT NULL REFERENCES chore_turns(id) ON DELETE CASCADE,
  to_turn_id uuid NOT NULL REFERENCES chore_turns(id) ON DELETE CASCADE,
  from_person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  to_person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  note text CHECK (note IS NULL OR length(note) <= 500),
  -- asked: waiting for the other brother. accepted: he said yes, waiting
  -- for a house manager. done: the turns have switched. void: one of the
  -- turns changed underneath it.
  status text NOT NULL DEFAULT 'asked'
    CHECK (status IN ('asked', 'accepted', 'done', 'declined', 'cancelled', 'refused', 'void')),
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  decided_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  decided_at timestamptz,
  CHECK (from_turn_id <> to_turn_id)
);
CREATE INDEX chore_swaps_group ON chore_swaps (group_id) WHERE status IN ('asked', 'accepted');
CREATE INDEX chore_swaps_from ON chore_swaps (from_turn_id);
CREATE INDEX chore_swaps_to ON chore_swaps (to_turn_id);
ALTER TABLE chore_swaps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON chore_swaps FROM PUBLIC, anon, authenticated;
GRANT SELECT ON chore_swaps TO authenticated;
CREATE POLICY chore_swaps_select ON chore_swaps FOR SELECT TO authenticated
  USING (
    from_person_id = (SELECT get_my_person_id())
    OR to_person_id = (SELECT get_my_person_id())
    OR group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- A turn can be traded while nobody has started it and it has not opened.
CREATE FUNCTION chore_turn_swappable(t chore_turns) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT t.status = 'todo' AND COALESCE(t.opens_at, t.due_at) > now();
$$;
REVOKE ALL ON FUNCTION chore_turn_swappable(chore_turns) FROM PUBLIC, anon, authenticated;

-- Open swaps whose turns have since been started, come due or changed hands.
CREATE FUNCTION void_stale_chore_swaps(p_group_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE chore_swaps s SET status = 'void'
   WHERE s.group_id = p_group_id AND s.status IN ('asked', 'accepted')
     AND NOT EXISTS (
       SELECT 1 FROM chore_turns a, chore_turns b
       WHERE a.id = s.from_turn_id AND b.id = s.to_turn_id
         AND a.person_id = s.from_person_id AND b.person_id = s.to_person_id
         AND chore_turn_swappable(a) AND chore_turn_swappable(b));
$$;
REVOKE ALL ON FUNCTION void_stale_chore_swaps(uuid) FROM PUBLIC, anon, authenticated;

-- ── Who I could trade with ───────────────────────────────────────────────
-- Other people's coming turns of the same chore. Says who has which date,
-- because a trade cannot be offered without it; nothing else about them.
CREATE FUNCTION chore_swap_options(p_turn_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t chore_turns%ROWTYPE;
BEGIN
  SELECT * INTO t FROM chore_turns WHERE id = p_turn_id;
  IF NOT FOUND OR t.person_id IS DISTINCT FROM get_my_person_id() OR NOT chore_turn_swappable(t)
     OR COALESCE((SELECT swap_mode FROM chore_settings WHERE group_id = t.group_id), 'off') = 'off' THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('turn_id', o.id, 'full_name', p.full_name,
                                        'opens_at', o.opens_at, 'due_at', o.due_at) ORDER BY o.due_at, p.full_name)
    FROM chore_turns o JOIN persons p ON p.id = o.person_id
    WHERE o.chore_id = t.chore_id AND o.slot_id <> t.slot_id AND o.person_id <> t.person_id
      AND chore_turn_swappable(o)
      -- neither of us may already be on the other turn
      AND NOT EXISTS (SELECT 1 FROM chore_turns x WHERE x.slot_id = o.slot_id AND x.person_id = t.person_id)
      AND NOT EXISTS (SELECT 1 FROM chore_turns x WHERE x.slot_id = t.slot_id AND x.person_id = o.person_id)
      AND NOT EXISTS (SELECT 1 FROM chore_swaps s WHERE s.status IN ('asked', 'accepted')
                      AND (o.id IN (s.from_turn_id, s.to_turn_id)))
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION chore_swap_options(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_swap_options(uuid) TO authenticated;

-- ── Asking ───────────────────────────────────────────────────────────────
CREATE FUNCTION request_chore_swap(p_my_turn_id uuid, p_their_turn_id uuid, p_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a chore_turns%ROWTYPE;
  b chore_turns%ROWTYPE;
  v_mode text;
  v_id uuid;
BEGIN
  SELECT * INTO a FROM chore_turns WHERE id = p_my_turn_id FOR UPDATE;
  IF NOT FOUND OR a.person_id IS DISTINCT FROM get_my_person_id() THEN
    RAISE EXCEPTION 'This is not your turn';
  END IF;
  SELECT swap_mode INTO v_mode FROM chore_settings WHERE group_id = a.group_id;
  IF COALESCE(v_mode, 'off') = 'off' THEN
    RAISE EXCEPTION 'Swapping is turned off in this house';
  END IF;
  PERFORM void_stale_chore_swaps(a.group_id);
  IF NOT chore_turn_swappable(a) THEN
    RAISE EXCEPTION 'This turn can no longer be swapped';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(chore_swap_options(p_my_turn_id)) o
                 WHERE o ->> 'turn_id' = p_their_turn_id::text) THEN
    RAISE EXCEPTION 'That turn cannot be traded for yours';
  END IF;
  IF EXISTS (SELECT 1 FROM chore_swaps s WHERE s.status IN ('asked', 'accepted')
             AND p_my_turn_id IN (s.from_turn_id, s.to_turn_id)) THEN
    RAISE EXCEPTION 'There is already a swap waiting on this turn';
  END IF;
  SELECT * INTO b FROM chore_turns WHERE id = p_their_turn_id;
  INSERT INTO chore_swaps (group_id, from_turn_id, to_turn_id, from_person_id, to_person_id, note)
  VALUES (a.group_id, a.id, b.id, a.person_id, b.person_id, NULLIF(btrim(p_note), ''))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION request_chore_swap(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION request_chore_swap(uuid, uuid, text) TO authenticated;

-- Switch the two turns. Called only once every needed yes is in.
CREATE FUNCTION chore_swap_carry_out(p_swap_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s chore_swaps%ROWTYPE;
  a chore_turns%ROWTYPE;
  b chore_turns%ROWTYPE;
BEGIN
  SELECT * INTO s FROM chore_swaps WHERE id = p_swap_id;
  SELECT * INTO a FROM chore_turns WHERE id = s.from_turn_id FOR UPDATE;
  SELECT * INTO b FROM chore_turns WHERE id = s.to_turn_id FOR UPDATE;
  IF a.person_id IS DISTINCT FROM s.from_person_id OR b.person_id IS DISTINCT FROM s.to_person_id
     OR NOT chore_turn_swappable(a) OR NOT chore_turn_swappable(b) THEN
    RAISE EXCEPTION 'One of these turns has changed, so the swap can no longer go through';
  END IF;
  UPDATE chore_turns SET person_id = s.to_person_id WHERE id = a.id;
  UPDATE chore_turns SET person_id = s.from_person_id WHERE id = b.id;
  UPDATE chore_swaps SET status = 'done' WHERE id = p_swap_id;
  -- anything else waiting on either turn no longer applies
  UPDATE chore_swaps SET status = 'void'
   WHERE status IN ('asked', 'accepted') AND id <> p_swap_id
     AND (from_turn_id IN (a.id, b.id) OR to_turn_id IN (a.id, b.id));
END;
$$;
REVOKE ALL ON FUNCTION chore_swap_carry_out(uuid) FROM PUBLIC, anon, authenticated;

-- ── The other brother answers ────────────────────────────────────────────
-- Returns the swap's new status: declined, accepted (now waits for a house
-- manager) or done.
CREATE FUNCTION answer_chore_swap(p_swap_id uuid, p_accept boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s chore_swaps%ROWTYPE;
  v_mode text;
BEGIN
  SELECT * INTO s FROM chore_swaps WHERE id = p_swap_id FOR UPDATE;
  IF NOT FOUND OR s.to_person_id IS DISTINCT FROM get_my_person_id() OR s.status <> 'asked' THEN
    RAISE EXCEPTION 'This swap is not waiting for your answer';
  END IF;
  IF NOT p_accept THEN
    UPDATE chore_swaps SET status = 'declined', answered_at = now() WHERE id = p_swap_id;
    RETURN 'declined';
  END IF;
  SELECT swap_mode INTO v_mode FROM chore_settings WHERE group_id = s.group_id;
  IF COALESCE(v_mode, 'off') = 'off' THEN
    RAISE EXCEPTION 'Swapping is turned off in this house';
  END IF;
  UPDATE chore_swaps SET answered_at = now() WHERE id = p_swap_id;
  IF v_mode = 'free' THEN
    PERFORM chore_swap_carry_out(p_swap_id);
    RETURN 'done';
  END IF;
  UPDATE chore_swaps SET status = 'accepted' WHERE id = p_swap_id;
  RETURN 'accepted';
END;
$$;
REVOKE ALL ON FUNCTION answer_chore_swap(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION answer_chore_swap(uuid, boolean) TO authenticated;

-- The person who asked takes it back, any time before it goes through.
CREATE FUNCTION cancel_chore_swap(p_swap_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_swaps SET status = 'cancelled'
   WHERE id = p_swap_id AND from_person_id = get_my_person_id() AND status IN ('asked', 'accepted');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'This swap can no longer be taken back';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION cancel_chore_swap(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION cancel_chore_swap(uuid) TO authenticated;

-- ── The house manager's yes or no (only after the other brother's yes) ───
CREATE FUNCTION decide_chore_swap(p_swap_id uuid, p_approve boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s chore_swaps%ROWTYPE;
BEGIN
  SELECT * INTO s FROM chore_swaps WHERE id = p_swap_id FOR UPDATE;
  IF NOT FOUND OR NOT chores_i_manage(s.group_id) THEN
    RAISE EXCEPTION 'Only a house manager or group admin can decide a swap';
  END IF;
  IF s.status <> 'accepted' THEN
    RAISE EXCEPTION 'This swap is not waiting for a house manager';
  END IF;
  UPDATE chore_swaps SET decided_by = get_my_person_id(), decided_at = now() WHERE id = p_swap_id;
  IF p_approve THEN
    PERFORM chore_swap_carry_out(p_swap_id);
  ELSE
    UPDATE chore_swaps SET status = 'refused' WHERE id = p_swap_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION decide_chore_swap(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION decide_chore_swap(uuid, boolean) TO authenticated;

-- ── What to show ─────────────────────────────────────────────────────────
-- Swaps still open that involve me, and, for a house manager, the ones
-- waiting for a yes. role: from (I asked) | to (I was asked) | manager.
CREATE FUNCTION chore_swaps_open(p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_manager boolean := chores_i_manage(p_group_id);
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) AND NOT v_manager THEN
    RETURN '[]'::jsonb;
  END IF;
  PERFORM void_stale_chore_swaps(p_group_id);
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'status', s.status, 'note', s.note,
      'chore_name', c.name,
      'from_turn_id', s.from_turn_id, 'to_turn_id', s.to_turn_id,
      'from_name', fp.full_name, 'to_name', tp.full_name,
      'from_due', a.due_at, 'to_due', b.due_at,
      'role', CASE WHEN s.from_person_id = v_me THEN 'from' WHEN s.to_person_id = v_me THEN 'to' ELSE 'manager' END,
      'can_decide', v_manager AND s.status = 'accepted'
    ) ORDER BY s.created_at)
    FROM chore_swaps s
    JOIN chore_turns a ON a.id = s.from_turn_id
    JOIN chore_turns b ON b.id = s.to_turn_id
    JOIN chores c ON c.id = a.chore_id
    JOIN persons fp ON fp.id = s.from_person_id
    JOIN persons tp ON tp.id = s.to_person_id
    WHERE s.group_id = p_group_id AND s.status IN ('asked', 'accepted')
      AND (v_me IN (s.from_person_id, s.to_person_id) OR (v_manager AND s.status = 'accepted'))
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION chore_swaps_open(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_swaps_open(uuid) TO authenticated;
