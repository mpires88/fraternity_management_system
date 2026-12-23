-- Phase 21.3b (user decisions 2026-12-22):
--   * Arriving late and leaving a meeting are recorded, with the time.
--   * Whether a late arrival counts as present for attendance-rate
--     requirements is a chapter setting (default: it counts).
--   * The presiding officer determines the agenda: only the presiding
--     officer and admins edit it before the meeting; whoever takes the
--     minutes can add and remove once the meeting has started.

-- ── Roll call taken, late, left ──────────────────────────────────────────────

-- The moment the roll call was taken. Anyone marked present after it, while
-- the meeting is going on, arrived late.
ALTER TABLE meeting_minutes ADD COLUMN IF NOT EXISTS roll_call_at timestamptz;

ALTER TABLE event_attendance
  ADD COLUMN IF NOT EXISTS arrived_late_at timestamptz,
  ADD COLUMN IF NOT EXISTS left_at timestamptz;

-- The times belong to a present mark; the roll call decides what is late.
CREATE OR REPLACE FUNCTION event_attendance_meeting_times()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'present' THEN
    NEW.arrived_late_at := NULL;
    NEW.left_at := NULL;
    RETURN NEW;
  END IF;
  IF (TG_OP = 'INSERT' OR OLD.status <> 'present')
     AND coalesce(current_setting('app.attendance_times', true), '') = ''
     AND EXISTS (
       SELECT 1 FROM meeting_minutes m
       WHERE m.event_id = NEW.event_id AND m.roll_call_at IS NOT NULL AND m.adjourned_at IS NULL
     ) THEN
    NEW.arrived_late_at := now();
    NEW.left_at := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS event_attendance_meeting_times ON event_attendance;
CREATE TRIGGER event_attendance_meeting_times
  BEFORE INSERT OR UPDATE ON event_attendance
  FOR EACH ROW EXECUTE FUNCTION event_attendance_meeting_times();

-- "Roll call taken" (or not yet, to undo). For whoever writes the minutes.
CREATE OR REPLACE FUNCTION set_roll_call_taken(p_event_id uuid, p_taken boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  UPDATE meeting_minutes
  SET roll_call_at = CASE WHEN p_taken THEN coalesce(roll_call_at, now()) END,
      updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id AND called_to_order_at IS NOT NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION set_roll_call_taken(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_roll_call_taken(uuid, boolean) TO authenticated;

-- Marks a present member as arrived late or as having left (now), or takes
-- the mark off. p_what: 'late' | 'left'.
CREATE OR REPLACE FUNCTION set_attendance_time(
  p_event_id uuid, p_person_id uuid, p_what text, p_on boolean
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  IF NOT can_run_event(p_event_id) THEN
    RAISE EXCEPTION 'You do not run this event' USING ERRCODE = '42501';
  END IF;
  IF p_what NOT IN ('late', 'left') THEN
    RAISE EXCEPTION 'Mark a member as late or as having left' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published') THEN
    RAISE EXCEPTION 'These minutes are published. Take them back to a draft to change them'
      USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
  PERFORM set_config('app.attendance_times', '1', true);
  UPDATE event_attendance
  SET arrived_late_at = CASE WHEN p_what = 'late' THEN CASE WHEN p_on THEN coalesce(arrived_late_at, now()) END
                             ELSE arrived_late_at END,
      left_at = CASE WHEN p_what = 'left' THEN CASE WHEN p_on THEN coalesce(left_at, now()) END
                     ELSE left_at END
  WHERE event_id = p_event_id AND person_id = p_person_id AND status = 'present';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  PERFORM set_config('app.attendance_times', '', true);
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'Mark the member present first' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION set_attendance_time(uuid, uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_attendance_time(uuid, uuid, text, boolean) TO authenticated;

-- ── Does a late arrival count as present (chapter setting) ───────────────────

CREATE OR REPLACE FUNCTION late_counts_as_present(p_group_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT CASE WHEN jsonb_typeof(v) = 'boolean' THEN v::text::boolean END
    FROM (SELECT g.settings -> 'general' -> 'late_counts_as_present' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), true);
$$;

REVOKE ALL ON FUNCTION late_counts_as_present(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION late_counts_as_present(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION attendance_rate_events(p_requirement_id uuid, p_person_id uuid)
RETURNS TABLE (event_id uuid, title text, starts_at timestamptz, status text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, e.title, e.starts_at,
         CASE WHEN a.status = 'present' AND a.arrived_late_at IS NOT NULL
                   AND NOT late_counts_as_present(r.group_id)
              THEN 'absent' ELSE coalesce(a.status, 'absent') END
  FROM requirements r
  JOIN events e ON e.group_id = r.group_id AND e.term_id = r.term_id
  LEFT JOIN event_attendance a ON a.event_id = e.id AND a.person_id = p_person_id
  LEFT JOIN meeting_minutes m ON m.event_id = e.id
  WHERE r.id = p_requirement_id
    AND r.kind = 'attendance_rate'
    AND coalesce(e.takes_attendance, false)
    AND (r.rate_category_id IS NULL OR e.category_id = r.rate_category_id)
    AND coalesce(m.adjourned_at, e.ends_at, e.starts_at + interval '3 hours') <= now()
    AND e.starts_at::date >= coalesce((
      SELECT min(gm.started_at) FROM group_memberships gm
      WHERE gm.group_id = r.group_id AND gm.person_id = p_person_id
    ), '-infinity'::date)
$$;

-- The setting changed: recount the group's attendance-rate requirements.
CREATE OR REPLACE FUNCTION groups_recount_rates_on_late_setting()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT q.id FROM requirements q
    WHERE q.group_id = NEW.id AND q.kind = 'attendance_rate' AND q.stage = 'published' AND q.is_active
  LOOP
    PERFORM recount_attendance_rate(r.id);
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS groups_recount_rates_on_late_setting ON groups;
CREATE TRIGGER groups_recount_rates_on_late_setting
  AFTER UPDATE OF settings ON groups
  FOR EACH ROW
  WHEN ((OLD.settings -> 'general' -> 'late_counts_as_present')
        IS DISTINCT FROM (NEW.settings -> 'general' -> 'late_counts_as_present'))
  EXECUTE FUNCTION groups_recount_rates_on_late_setting();

-- ── The roster and the minutes carry the times ───────────────────────────────

CREATE OR REPLACE FUNCTION get_event_roster(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  m meeting_minutes;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR NOT can_run_event(p_event_id) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO m FROM meeting_minutes WHERE event_id = p_event_id;
  RETURN jsonb_build_object(
    'code', (SELECT c.code FROM event_checkin_codes c WHERE c.event_id = p_event_id),
    'checkin_open', event_checkin_open(e.starts_at, e.ends_at),
    'can_excuse', NOT EXISTS (
        SELECT 1 FROM event_categories c WHERE c.id = e.category_id AND c.slug = 'chapter_meeting'
      ) OR e.group_id IN (SELECT get_my_presiding_group_ids())
        OR e.group_id IN (SELECT get_my_admin_group_ids()),
    -- Late and left can be marked while the minutes are a started draft.
    'meeting_started', m.called_to_order_at IS NOT NULL AND m.status = 'draft',
    'roll_call_at', m.roll_call_at,
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'person_id', p.id, 'name', p.full_name,
               'status', a.status, 'method', a.method, 'note', a.note,
               'marked_by_name', mb.full_name,
               'arrived_late_at', a.arrived_late_at, 'left_at', a.left_at
             ) ORDER BY p.full_name, p.id)
      FROM (
        SELECT DISTINCT gm.person_id
        FROM group_memberships gm
        JOIN status_definitions sd ON sd.id = gm.status_id
        WHERE gm.group_id = e.group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
        UNION
        SELECT a2.person_id FROM event_attendance a2 WHERE a2.event_id = p_event_id
      ) x
      JOIN persons p ON p.id = x.person_id
      LEFT JOIN event_attendance a ON a.event_id = p_event_id AND a.person_id = p.id
      LEFT JOIN persons mb ON mb.id = a.marked_by
    ), '[]'::jsonb)
  );
END $$;

-- What get_meeting_minutes adds for its readers: when the roll call was
-- taken, who arrived late and who left, each with the time.
CREATE OR REPLACE FUNCTION get_meeting_arrivals(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT can_read_minutes(p_event_id) THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'roll_call_at', (SELECT m.roll_call_at FROM meeting_minutes m WHERE m.event_id = p_event_id),
    'late', coalesce((
      SELECT jsonb_agg(jsonb_build_object('name', p.full_name, 'at', a.arrived_late_at) ORDER BY a.arrived_late_at, p.full_name)
      FROM event_attendance a JOIN persons p ON p.id = a.person_id
      WHERE a.event_id = p_event_id AND a.status = 'present' AND a.arrived_late_at IS NOT NULL
    ), '[]'::jsonb),
    'left', coalesce((
      SELECT jsonb_agg(jsonb_build_object('name', p.full_name, 'at', a.left_at) ORDER BY a.left_at, p.full_name)
      FROM event_attendance a JOIN persons p ON p.id = a.person_id
      WHERE a.event_id = p_event_id AND a.status = 'present' AND a.left_at IS NOT NULL
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_meeting_arrivals(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_meeting_arrivals(uuid) TO authenticated;

-- ── The presiding officer determines the agenda ──────────────────────────────

CREATE OR REPLACE FUNCTION can_edit_agenda(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published'
  ) AND (
    can_assign_minutes(p_event_id)
    OR (can_write_minutes(p_event_id) AND EXISTS (
      SELECT 1 FROM meeting_minutes m
      WHERE m.event_id = p_event_id AND m.called_to_order_at IS NOT NULL
    ))
  )
$$;
