-- Phase 29.3: a chore can require a photo, taken in the app when it is done.
--
-- Rules (docs/PLAN.md, 2026-12-12): a photo is either required or not asked
-- for. A required photo is taken live with the camera inside the app and
-- time-stamped; there is no upload from the photo library.
--
-- This file holds the columns and the rules. The private bucket and who can
-- read or add a photo are in 20261228000004 (kept apart because the offline
-- test database has no file storage).
--
-- A photo's path is  <group id>/turn/<turn id>/<file>.jpg
--                or  <group id>/pickup/<claim id>/<file>.jpg

ALTER TABLE chore_turns
  ADD COLUMN photo_path text CHECK (photo_path IS NULL OR length(photo_path) <= 300),
  ADD COLUMN photo_taken_at timestamptz;
ALTER TABLE chore_pickups
  ADD COLUMN photo_path text CHECK (photo_path IS NULL OR length(photo_path) <= 300),
  ADD COLUMN photo_taken_at timestamptz;

-- Is this file really in the bucket, and was it added in the last few
-- minutes? The real check is put in by 20261228000004. Here it only asks
-- for a path, so that the rules can be tested without a file store.
CREATE FUNCTION chore_photo_is_fresh(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_path IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION chore_photo_is_fresh(text) FROM PUBLIC, anon, authenticated;

-- ── Marking a turn done, now with its photo ──────────────────────────────
DROP FUNCTION mark_chore_done(uuid, text);
CREATE FUNCTION mark_chore_done(p_turn_id uuid, p_note text, p_photo_path text) RETURNS text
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
    IF p_photo_path IS NULL
       OR p_photo_path NOT LIKE t.group_id::text || '/turn/' || t.id::text || '/%'
       OR NOT chore_photo_is_fresh(p_photo_path) THEN
      RAISE EXCEPTION 'This chore needs a photo taken in the app just now';
    END IF;
  END IF;
  v_status := CASE WHEN t.needs_check THEN 'waiting' ELSE 'done' END;
  UPDATE chore_turns SET
    status = v_status, done_at = now(), done_note = NULLIF(btrim(p_note), ''),
    photo_path = CASE WHEN t.requires_photo THEN p_photo_path END,
    photo_taken_at = CASE WHEN t.requires_photo THEN now() END
  WHERE id = p_turn_id;
  RETURN v_status;
END;
$$;
REVOKE ALL ON FUNCTION mark_chore_done(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mark_chore_done(uuid, text, text) TO authenticated;

-- Undo also lets go of the photo: doing it again needs a new one.
CREATE OR REPLACE FUNCTION undo_chore_done(p_turn_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  UPDATE chore_turns t SET
    status = CASE WHEN t.sent_back_at IS NOT NULL AND t.fix_by > now() THEN 'sent_back' ELSE 'todo' END,
    done_at = NULL, done_note = NULL, photo_path = NULL, photo_taken_at = NULL
  WHERE t.id = p_turn_id AND t.person_id = get_my_person_id()
    AND (t.status = 'waiting' OR (t.status = 'done' AND t.checked_at IS NULL AND t.closes_at > now()));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'This can no longer be undone';
  END IF;
END;
$$;

-- ── A picked-up chore, the same ──────────────────────────────────────────
DROP FUNCTION mark_pickup_done(uuid, text);
CREATE FUNCTION mark_pickup_done(p_pickup_id uuid, p_note text, p_photo_path text) RETURNS text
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
    IF p_photo_path IS NULL
       OR p_photo_path NOT LIKE k.group_id::text || '/pickup/' || k.id::text || '/%'
       OR NOT chore_photo_is_fresh(p_photo_path) THEN
      RAISE EXCEPTION 'This chore needs a photo taken in the app just now';
    END IF;
  END IF;
  v_status := CASE WHEN t.needs_check THEN 'waiting' ELSE 'done' END;
  UPDATE chore_pickups SET
    status = v_status, done_at = now(), done_note = NULLIF(btrim(p_note), ''),
    photo_path = CASE WHEN t.requires_photo THEN p_photo_path END,
    photo_taken_at = CASE WHEN t.requires_photo THEN now() END
  WHERE id = p_pickup_id;
  RETURN v_status;
END;
$$;
REVOKE ALL ON FUNCTION mark_pickup_done(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mark_pickup_done(uuid, text, text) TO authenticated;

-- ── Who may add, and who may see, a chore photo ──────────────────────────
-- Used by the storage rules in the next file; kept here so they are tested.
-- Add: only into the folder of my own turn or claim, while it can still be
-- marked done, and only when that chore asks for a photo.
CREATE FUNCTION chore_photo_can_add(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE split_part(p_path, '/', 2)
    WHEN 'turn' THEN EXISTS (
      SELECT 1 FROM chore_turns t
      WHERE t.id::text = split_part(p_path, '/', 3)
        AND t.group_id::text = split_part(p_path, '/', 1)
        AND t.person_id = get_my_person_id()
        AND t.requires_photo
        AND t.status IN ('todo', 'sent_back')
        AND (t.opens_at IS NULL OR t.opens_at <= now()))
    WHEN 'pickup' THEN EXISTS (
      SELECT 1 FROM chore_pickups k JOIN chore_turns t ON t.id = k.turn_id
      WHERE k.id::text = split_part(p_path, '/', 3)
        AND k.group_id::text = split_part(p_path, '/', 1)
        AND k.person_id = get_my_person_id()
        AND t.requires_photo
        AND k.status = 'claimed' AND k.expires_at > now())
    ELSE false
  END;
$$;
REVOKE ALL ON FUNCTION chore_photo_can_add(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_photo_can_add(text) TO authenticated;

-- See: the person whose turn or claim it is, and the house managers.
CREATE FUNCTION chore_photo_can_see(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT split_part(p_path, '/', 1) IN (SELECT g::text FROM get_my_module_admin_group_ids('house_manager') g)
    OR CASE split_part(p_path, '/', 2)
      WHEN 'turn' THEN EXISTS (
        SELECT 1 FROM chore_turns t
        WHERE t.id::text = split_part(p_path, '/', 3) AND t.person_id = get_my_person_id())
      WHEN 'pickup' THEN EXISTS (
        SELECT 1 FROM chore_pickups k
        WHERE k.id::text = split_part(p_path, '/', 3) AND k.person_id = get_my_person_id())
      ELSE false
    END;
$$;
REVOKE ALL ON FUNCTION chore_photo_can_see(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION chore_photo_can_see(text) TO authenticated;
