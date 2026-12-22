-- Phase 20.8a: event categories and attendance (PLAN decisions 10 and 11).
--
-- 1. Event categories: every group gets a preset list (renamable, never
--    removed); admins add, rename and archive others. Each category says who
--    runs it (a position) and whether attendance is taken.
-- 2. Events: admins, and the holders of the position that runs the event's
--    category, create and edit events.
-- 3. Attendance: the people who run an event mark who came or excuse an
--    absence; members check themselves in with a code that works only
--    during the event.
--
-- All writes to attendance go through the functions below; the tables have
-- no write policies.

-- ── 1. Event categories ──────────────────────────────────────────────────────

ALTER TABLE event_categories
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS is_preset boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS takes_attendance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS run_by_position_id uuid REFERENCES positions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 100;

CREATE UNIQUE INDEX IF NOT EXISTS event_categories_group_slug_key
  ON event_categories (group_id, slug) WHERE slug IS NOT NULL;

-- The preset list. `kind` is the events.kind an event in it is stored with.
CREATE TABLE IF NOT EXISTS event_category_presets (
  slug text PRIMARY KEY,
  name text NOT NULL,
  color text NOT NULL,
  kind text NOT NULL,
  takes_attendance boolean NOT NULL,
  display_order integer NOT NULL
);

ALTER TABLE event_category_presets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS event_category_presets_select ON event_category_presets;
CREATE POLICY event_category_presets_select ON event_category_presets
  FOR SELECT USING (true);

INSERT INTO event_category_presets (slug, name, color, kind, takes_attendance, display_order) VALUES
  ('chapter_meeting',    'Chapter meeting',         '#3b46a8', 'meeting',     true,  10),
  ('exec_board_meeting', 'Executive board meeting', '#6d4fc4', 'meeting',     true,  20),
  ('committee_meeting',  'Committee meeting',       '#8a8f98', 'meeting',     false, 30),
  ('community_service',  'Community service',       '#2f8f5b', 'service',     false, 40),
  ('philanthropy',       'Philanthropy',            '#c2731d', 'service',     false, 50),
  ('social',             'Social',                  '#d0457a', 'social',      false, 60),
  ('recruitment',        'Recruitment',             '#1f8fa3', 'recruitment', false, 70),
  ('ritual',             'Ritual',                  '#7a5a2e', 'other',       false, 80),
  ('other',              'Other',                   '#6b7280', 'other',       false, 90)
ON CONFLICT (slug) DO NOTHING;

-- Gives one group the presets it lacks. A category the group already has
-- under the same name becomes the preset rather than a second copy.
CREATE OR REPLACE FUNCTION make_event_category_presets(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p event_category_presets;
  v_existing uuid;
BEGIN
  PERFORM set_config('app.event_presets', '1', true);
  FOR p IN SELECT * FROM event_category_presets ORDER BY display_order LOOP
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM event_categories c WHERE c.group_id = p_group_id AND c.slug = p.slug
    );
    SELECT c.id INTO v_existing FROM event_categories c
    WHERE c.group_id = p_group_id AND c.slug IS NULL AND lower(c.name) = lower(p.name)
    ORDER BY c.id LIMIT 1;
    IF v_existing IS NOT NULL THEN
      UPDATE event_categories
      SET slug = p.slug, is_preset = true, display_order = p.display_order,
          takes_attendance = p.takes_attendance, color = coalesce(color, p.color)
      WHERE id = v_existing;
    ELSE
      INSERT INTO event_categories (group_id, name, color, slug, is_preset, takes_attendance, display_order)
      VALUES (p_group_id, p.name, p.color, p.slug, true, p.takes_attendance, p.display_order);
    END IF;
  END LOOP;
  PERFORM set_config('app.event_presets', '', true);
END $$;

REVOKE ALL ON FUNCTION make_event_category_presets(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION make_event_category_presets(uuid) TO service_role;

CREATE OR REPLACE FUNCTION guard_event_category_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_system boolean := coalesce(current_setting('app.event_presets', true), '') = '1';
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_preset AND EXISTS (SELECT 1 FROM groups g WHERE g.id = OLD.group_id) THEN
      RAISE EXCEPTION 'A built-in event category cannot be removed' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  NEW.name := btrim(NEW.name);
  IF NEW.name = '' THEN
    RAISE EXCEPTION 'An event category needs a name' USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT v_system AND (NEW.slug IS NOT NULL OR NEW.is_preset) THEN
      RAISE EXCEPTION 'Built-in event categories are made by the system' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.group_id IS DISTINCT FROM OLD.group_id THEN
      RAISE EXCEPTION 'An event category cannot be moved to another group' USING ERRCODE = '42501';
    END IF;
    IF NOT v_system AND (NEW.slug IS DISTINCT FROM OLD.slug OR NEW.is_preset IS DISTINCT FROM OLD.is_preset) THEN
      RAISE EXCEPTION 'Whether an event category is built in cannot be changed' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_preset AND NEW.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'A built-in event category cannot be archived. Rename it instead'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- One name per group, archived ones included.
  IF NEW.group_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM event_categories c
    WHERE c.group_id = NEW.group_id AND c.id <> NEW.id AND lower(c.name) = lower(NEW.name)
  ) AND (TG_OP = 'INSERT' OR lower(NEW.name) <> lower(OLD.name)) THEN
    RAISE EXCEPTION 'There is already an event category called "%"', NEW.name
      USING ERRCODE = '23505';
  END IF;

  IF NEW.run_by_position_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM positions p WHERE p.id = NEW.run_by_position_id AND p.group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That position is not part of this group' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS event_categories_write_guard ON event_categories;
CREATE TRIGGER event_categories_write_guard
  BEFORE INSERT OR UPDATE OR DELETE ON event_categories
  FOR EACH ROW EXECUTE FUNCTION guard_event_category_write();

-- Every group has the presets: the ones that exist, and new ones.
DO $$
DECLARE g record;
BEGIN
  FOR g IN SELECT id FROM groups LOOP
    PERFORM make_event_category_presets(g.id);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION groups_make_event_categories()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM make_event_category_presets(NEW.id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS groups_event_categories ON groups;
CREATE TRIGGER groups_event_categories
  AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION groups_make_event_categories();

-- Who sees and changes categories: members read, admins write. Nothing is
-- deleted (archive instead), so there is no delete policy.
DROP POLICY IF EXISTS event_categories_select ON event_categories;
CREATE POLICY event_categories_select ON event_categories
  FOR SELECT USING (group_id IS NULL OR group_id IN (SELECT get_my_group_ids()));

DROP POLICY IF EXISTS event_categories_insert ON event_categories;
CREATE POLICY event_categories_insert ON event_categories
  FOR INSERT WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

DROP POLICY IF EXISTS event_categories_update ON event_categories;
CREATE POLICY event_categories_update ON event_categories
  FOR UPDATE USING (group_id IN (SELECT get_my_admin_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

-- ── 2. Who runs a category ───────────────────────────────────────────────────
-- The holders of its position. A chapter meeting with no position chosen is
-- run by the presiding officer.

CREATE OR REPLACE FUNCTION get_my_run_event_category_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id FROM event_categories c
  WHERE c.archived_at IS NULL
    AND c.group_id IN (SELECT get_my_group_ids())
    AND (
      c.run_by_position_id IN (SELECT get_my_position_ids())
      OR (c.slug = 'chapter_meeting' AND c.run_by_position_id IS NULL
          AND c.group_id IN (SELECT get_my_presiding_group_ids()))
    )
$$;

REVOKE ALL ON FUNCTION get_my_run_event_category_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_run_event_category_ids() TO authenticated, service_role;

-- May I run this event: an admin of its group, or I run its category.
CREATE OR REPLACE FUNCTION can_run_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM events e
    WHERE e.id = p_event_id
      AND (e.group_id IN (SELECT get_my_admin_group_ids())
           OR e.category_id IN (SELECT get_my_run_event_category_ids()))
  )
$$;

REVOKE ALL ON FUNCTION can_run_event(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_run_event(uuid) TO authenticated, service_role;

-- What the app needs to know about the caller in one group.
CREATE OR REPLACE FUNCTION get_my_event_access(p_group_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'is_admin', p_group_id IN (SELECT get_my_admin_group_ids()),
    'is_presiding', p_group_id IN (SELECT get_my_presiding_group_ids()),
    'run_category_ids', coalesce((
      SELECT jsonb_agg(c.id) FROM event_categories c
      WHERE c.group_id = p_group_id AND c.id IN (SELECT get_my_run_event_category_ids())
    ), '[]'::jsonb)
  )
$$;

REVOKE ALL ON FUNCTION get_my_event_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_event_access(uuid) TO authenticated;

-- ── 3. Events ────────────────────────────────────────────────────────────────

ALTER TABLE events ADD COLUMN IF NOT EXISTS takes_attendance boolean;

CREATE OR REPLACE FUNCTION guard_event_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c event_categories;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    RAISE EXCEPTION 'An event cannot be moved to another group' USING ERRCODE = '42501';
  END IF;
  IF NEW.category_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id) THEN
    SELECT * INTO c FROM event_categories WHERE id = NEW.category_id;
    IF c.id IS NULL OR c.group_id IS DISTINCT FROM NEW.group_id THEN
      RAISE EXCEPTION 'That event category is not part of this group' USING ERRCODE = '22023';
    END IF;
    IF c.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'That event category is archived' USING ERRCODE = '22023';
    END IF;
    IF NEW.takes_attendance IS NULL THEN
      NEW.takes_attendance := c.takes_attendance;
    END IF;
  END IF;
  NEW.takes_attendance := coalesce(NEW.takes_attendance, false);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS events_write_guard ON events;
CREATE TRIGGER events_write_guard
  BEFORE INSERT OR UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION guard_event_write();

UPDATE events SET takes_attendance = false WHERE takes_attendance IS NULL;

-- Admins, recruitment managers for recruitment events (as before), and now
-- the people who run the event's category.
DROP POLICY IF EXISTS events_insert ON events;
CREATE POLICY events_insert ON events FOR INSERT WITH CHECK (
  group_id IN (SELECT get_my_admin_group_ids())
  OR (kind = 'recruitment' AND group_id IN (SELECT get_my_module_admin_group_ids('rush')))
  OR (group_id IN (SELECT get_my_group_ids())
      AND category_id IN (SELECT get_my_run_event_category_ids()))
);

DROP POLICY IF EXISTS events_update ON events;
CREATE POLICY events_update ON events FOR UPDATE USING (
  group_id IN (SELECT get_my_admin_group_ids())
  OR (kind = 'recruitment' AND group_id IN (SELECT get_my_module_admin_group_ids('rush')))
  OR (group_id IN (SELECT get_my_group_ids())
      AND category_id IN (SELECT get_my_run_event_category_ids()))
) WITH CHECK (
  group_id IN (SELECT get_my_admin_group_ids())
  OR (kind = 'recruitment' AND group_id IN (SELECT get_my_module_admin_group_ids('rush')))
  OR (group_id IN (SELECT get_my_group_ids())
      AND category_id IN (SELECT get_my_run_event_category_ids()))
);

DROP POLICY IF EXISTS events_delete ON events;
CREATE POLICY events_delete ON events FOR DELETE USING (
  group_id IN (SELECT get_my_admin_group_ids())
  OR (kind = 'recruitment' AND group_id IN (SELECT get_my_module_admin_group_ids('rush')))
  OR (group_id IN (SELECT get_my_group_ids())
      AND category_id IN (SELECT get_my_run_event_category_ids()))
);

-- ── 4. Attendance ────────────────────────────────────────────────────────────
-- One row per member who came or was excused. No row = not there.

CREATE TABLE IF NOT EXISTS event_attendance (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id),
  status text NOT NULL CHECK (status IN ('present', 'excused')),
  method text NOT NULL CHECK (method IN ('officer', 'code')),
  note text,
  marked_by uuid NOT NULL REFERENCES persons(id),
  marked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, person_id)
);

CREATE INDEX IF NOT EXISTS event_attendance_person_idx ON event_attendance (person_id);

ALTER TABLE event_attendance ENABLE ROW LEVEL SECURITY;

-- A member sees their own; the people who run the event see everyone's.
DROP POLICY IF EXISTS event_attendance_select ON event_attendance;
CREATE POLICY event_attendance_select ON event_attendance FOR SELECT USING (
  person_id = (SELECT get_my_person_id()) OR can_run_event(event_id)
);

-- The check-in code of an event. Read and written only through functions.
CREATE TABLE IF NOT EXISTS event_checkin_codes (
  event_id uuid PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  code text NOT NULL,
  created_by uuid NOT NULL REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE event_checkin_codes ENABLE ROW LEVEL SECURITY;

-- Writes go through the functions below only.
REVOKE ALL ON event_attendance, event_checkin_codes FROM authenticated, anon;
GRANT SELECT ON event_attendance, event_category_presets TO authenticated;
GRANT ALL ON event_attendance, event_checkin_codes, event_category_presets TO service_role;

-- When a member can check themselves in: from 15 minutes before the start
-- to the end (three hours after the start when no end is set).
CREATE OR REPLACE FUNCTION event_checkin_open(p_starts_at timestamptz, p_ends_at timestamptz)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT now() >= p_starts_at - interval '15 minutes'
     AND now() <= coalesce(p_ends_at, p_starts_at + interval '3 hours')
$$;

-- The people who run the event mark members present, excused, or not there.
-- Returns how many members were marked.
CREATE OR REPLACE FUNCTION set_event_attendance(
  p_event_id uuid, p_person_ids uuid[], p_status text, p_note text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  v_slug text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_ids uuid[];
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR NOT can_run_event(p_event_id) THEN
    RAISE EXCEPTION 'You do not run this event' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(e.takes_attendance, false) THEN
    RAISE EXCEPTION 'Attendance is not taken at this event' USING ERRCODE = '22023';
  END IF;
  IF p_status NOT IN ('present', 'excused', 'absent') THEN
    RAISE EXCEPTION 'Mark members present, excused or not there' USING ERRCODE = '22023';
  END IF;

  SELECT array_agg(DISTINCT x) INTO v_ids FROM unnest(coalesce(p_person_ids, '{}')) x;
  IF v_ids IS NULL THEN
    RETURN 0;
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_ids) x WHERE NOT is_person_in_group(x, e.group_id)) THEN
    RAISE EXCEPTION 'Only current members of this group can be marked' USING ERRCODE = '22023';
  END IF;

  IF p_status = 'excused' THEN
    IF v_note IS NULL THEN
      RAISE EXCEPTION 'Write the reason for the excused absence' USING ERRCODE = '22023';
    END IF;
    -- For chapter meetings the presiding officer grants excused absences.
    SELECT c.slug INTO v_slug FROM event_categories c WHERE c.id = e.category_id;
    IF v_slug = 'chapter_meeting'
       AND e.group_id NOT IN (SELECT get_my_presiding_group_ids())
       AND e.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
      RAISE EXCEPTION 'Only the presiding officer can excuse an absence from a chapter meeting'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_status = 'absent' THEN
    DELETE FROM event_attendance WHERE event_id = p_event_id AND person_id = ANY (v_ids);
  ELSE
    INSERT INTO event_attendance (event_id, person_id, status, method, note, marked_by)
    SELECT p_event_id, x, p_status, 'officer',
           CASE WHEN p_status = 'excused' THEN v_note END, v_me
    FROM unnest(v_ids) x
    ON CONFLICT (event_id, person_id) DO UPDATE
      SET status = EXCLUDED.status, method = 'officer', note = EXCLUDED.note,
          marked_by = EXCLUDED.marked_by, marked_at = now();
  END IF;
  RETURN cardinality(v_ids);
END $$;

REVOKE ALL ON FUNCTION set_event_attendance(uuid, uuid[], text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_event_attendance(uuid, uuid[], text, text) TO authenticated;

-- Start (or restart, with a new code) member check-in. Returns the code.
CREATE OR REPLACE FUNCTION start_event_checkin(p_event_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  -- No 0/O, 1/I/L: read aloud and typed on a phone.
  v_alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text := '';
  -- The first six bytes of a random uuid are all random.
  v_bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  i integer;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR NOT can_run_event(p_event_id) THEN
    RAISE EXCEPTION 'You do not run this event' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(e.takes_attendance, false) THEN
    RAISE EXCEPTION 'Attendance is not taken at this event' USING ERRCODE = '22023';
  END IF;
  FOR i IN 1..6 LOOP
    v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_bytes, i - 1) % length(v_alphabet)), 1);
  END LOOP;
  INSERT INTO event_checkin_codes (event_id, code, created_by) VALUES (p_event_id, v_code, v_me)
  ON CONFLICT (event_id) DO UPDATE
    SET code = EXCLUDED.code, created_by = EXCLUDED.created_by, created_at = now();
  RETURN v_code;
END $$;

REVOKE ALL ON FUNCTION start_event_checkin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION start_event_checkin(uuid) TO authenticated;

-- Stop member check-in: the code stops working.
CREATE OR REPLACE FUNCTION stop_event_checkin(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT can_run_event(p_event_id) THEN
    RAISE EXCEPTION 'You do not run this event' USING ERRCODE = '42501';
  END IF;
  DELETE FROM event_checkin_codes WHERE event_id = p_event_id;
END $$;

REVOKE ALL ON FUNCTION stop_event_checkin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION stop_event_checkin(uuid) TO authenticated;

-- A member checks themselves in with the code, during the event only.
CREATE OR REPLACE FUNCTION check_in_to_event(p_event_id uuid, p_code text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  v_code text;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR NOT is_person_in_group(v_me, e.group_id) THEN
    RAISE EXCEPTION 'That event is not on your calendar' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(e.takes_attendance, false) THEN
    RAISE EXCEPTION 'Attendance is not taken at this event' USING ERRCODE = '22023';
  END IF;
  IF NOT event_checkin_open(e.starts_at, e.ends_at) THEN
    RAISE EXCEPTION 'You can check in only while the event is going on. Ask the officer running it to mark you'
      USING ERRCODE = '22023';
  END IF;
  SELECT c.code INTO v_code FROM event_checkin_codes c WHERE c.event_id = p_event_id;
  IF v_code IS NULL THEN
    RAISE EXCEPTION 'Check-in has not been opened for this event' USING ERRCODE = '22023';
  END IF;
  IF upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')) <> v_code THEN
    RAISE EXCEPTION 'That code is not right' USING ERRCODE = '22023';
  END IF;
  INSERT INTO event_attendance (event_id, person_id, status, method, marked_by)
  VALUES (p_event_id, v_me, 'present', 'code', v_me)
  ON CONFLICT (event_id, person_id) DO UPDATE
    SET status = 'present', method = 'code', note = NULL, marked_by = v_me, marked_at = now()
    WHERE event_attendance.status <> 'present';
END $$;

REVOKE ALL ON FUNCTION check_in_to_event(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION check_in_to_event(uuid, text) TO authenticated;

-- For the people who run the event: every current member and how they are
-- marked, plus the check-in code if check-in is open.
CREATE OR REPLACE FUNCTION get_event_roster(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR NOT can_run_event(p_event_id) THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'code', (SELECT c.code FROM event_checkin_codes c WHERE c.event_id = p_event_id),
    'checkin_open', event_checkin_open(e.starts_at, e.ends_at),
    'can_excuse', NOT EXISTS (
        SELECT 1 FROM event_categories c WHERE c.id = e.category_id AND c.slug = 'chapter_meeting'
      ) OR e.group_id IN (SELECT get_my_presiding_group_ids())
        OR e.group_id IN (SELECT get_my_admin_group_ids()),
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'person_id', p.id, 'name', p.full_name,
               'status', a.status, 'method', a.method, 'note', a.note,
               'marked_by_name', mb.full_name
             ) ORDER BY p.full_name, p.id)
      FROM (
        SELECT DISTINCT gm.person_id
        FROM group_memberships gm
        JOIN status_definitions sd ON sd.id = gm.status_id
        WHERE gm.group_id = e.group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
        UNION
        SELECT a2.person_id FROM event_attendance a2 WHERE a2.event_id = p_event_id
      ) m
      JOIN persons p ON p.id = m.person_id
      LEFT JOIN event_attendance a ON a.event_id = p_event_id AND a.person_id = p.id
      LEFT JOIN persons mb ON mb.id = a.marked_by
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_event_roster(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_event_roster(uuid) TO authenticated;
