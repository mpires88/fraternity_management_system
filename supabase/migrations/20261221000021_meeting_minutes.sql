-- Phase 21.3: minutes (PLAN Phase 21, decisions 1-5, 9, 11, 12, 16).
--
-- The minutes of a meeting are its agenda sections filled in: notes on a
-- section, an outcome on each item. `meeting_minutes` holds the state of
-- one meeting's minutes: draft or published, the recorded call to order
-- and adjournment, and who was handed the note-taking for this meeting.
--
-- Nobody reads or writes these tables directly. A draft is seen only by
-- the people who can write it; published minutes go to the audience the
-- kind of meeting names; a closed section's notes go only to the closed
-- audience, everyone else gets "closed session held" and what was released.
--
-- Motions and their counts are 21.4, approval of the last minutes 21.5,
-- the deadline hand-over and reminders 21.6.

CREATE TABLE IF NOT EXISTS meeting_minutes (
  event_id uuid PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  -- NULL until "Start meeting" (a row can exist earlier: a hand-over).
  called_to_order_at timestamptz,
  adjourned_at timestamptz,
  -- The person handed the note-taking for this one meeting.
  note_taker_id uuid REFERENCES persons(id) ON DELETE SET NULL,
  published_at timestamptz,
  published_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  CONSTRAINT meeting_minutes_times_check
    CHECK (adjourned_at IS NULL OR (called_to_order_at IS NOT NULL AND adjourned_at > called_to_order_at)),
  CONSTRAINT meeting_minutes_published_check
    CHECK (status <> 'published' OR (adjourned_at IS NOT NULL AND published_at IS NOT NULL))
);

ALTER TABLE meeting_minutes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meeting_minutes FROM anon, authenticated;
GRANT ALL ON meeting_minutes TO service_role;

ALTER TABLE meeting_sections
  ADD COLUMN IF NOT EXISTS notes text CHECK (notes IS NULL OR char_length(notes) <= 10000),
  -- What a closed section lets everyone know: "closed session held" plus this.
  ADD COLUMN IF NOT EXISTS released_note text
    CHECK (released_note IS NULL OR char_length(released_note) <= 2000);
ALTER TABLE meeting_items
  ADD COLUMN IF NOT EXISTS outcome text CHECK (outcome IS NULL OR char_length(outcome) <= 4000);

-- ── Who may do what ──────────────────────────────────────────────────────────

-- The presiding officer and admins: they can hand the note-taking over.
CREATE OR REPLACE FUNCTION can_assign_minutes(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM events e
    WHERE e.id = p_event_id
      AND e.group_id IN (SELECT get_my_group_ids())
      AND (e.group_id IN (SELECT get_my_presiding_group_ids())
           OR e.group_id IN (SELECT get_my_admin_group_ids()))
  )
$$;

REVOKE ALL ON FUNCTION can_assign_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_assign_minutes(uuid) TO authenticated, service_role;

-- The minutes are written by the office the kind of meeting names, the
-- presiding officer, the person handed this meeting, and admins.
CREATE OR REPLACE FUNCTION can_write_minutes(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT can_assign_minutes(p_event_id) OR EXISTS (
    SELECT 1 FROM events e
    JOIN event_categories c ON c.id = e.category_id
    WHERE e.id = p_event_id
      AND e.group_id IN (SELECT get_my_group_ids())
      AND c.minutes_position_id IN (SELECT get_my_position_ids())
  ) OR EXISTS (
    SELECT 1 FROM meeting_minutes m JOIN events e ON e.id = m.event_id
    WHERE m.event_id = p_event_id
      AND m.note_taker_id = (SELECT get_my_person_id())
      AND e.group_id IN (SELECT get_my_group_ids())
  )
$$;

REVOKE ALL ON FUNCTION can_write_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_write_minutes(uuid) TO authenticated, service_role;

-- Roll call is part of the minutes: whoever writes the minutes of a meeting
-- takes its attendance too (the roster, marking, the check-in code).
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
  ) OR (
    can_write_minutes(p_event_id) AND EXISTS (
      SELECT 1 FROM events e JOIN event_categories c ON c.id = e.category_id
      WHERE e.id = p_event_id AND c.keeps_minutes
    )
  )
$$;

-- The agenda: also the people who write the minutes (sections are added
-- and removed during the meeting). Once the minutes are published the
-- agenda is closed to changes.
CREATE OR REPLACE FUNCTION can_edit_agenda(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published'
  ) AND (
    can_run_event(p_event_id)
    OR can_write_minutes(p_event_id)
    OR EXISTS (
      SELECT 1 FROM events e
      WHERE e.id = p_event_id AND e.group_id IN (SELECT get_my_presiding_group_ids())
    )
  )
$$;

-- Closed sections: as in 21.2, but the people who run the meeting keep
-- reading them after publication, when the agenda can no longer be edited.
CREATE OR REPLACE FUNCTION can_read_closed_sections(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  c event_categories;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN false;
  END IF;
  IF can_run_event(p_event_id) OR can_write_minutes(p_event_id) THEN RETURN true; END IF;
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  IF c.id IS NULL THEN RETURN false; END IF;
  IF c.closed_audience = 'statuses' THEN
    RETURN EXISTS (
      SELECT 1 FROM group_memberships gm
      WHERE gm.person_id = v_me AND gm.group_id = e.group_id AND gm.ended_at IS NULL
        AND gm.status_id = ANY (c.closed_audience_status_ids)
    );
  ELSIF c.closed_audience = 'subgroup' THEN
    RETURN EXISTS (
      SELECT 1 FROM subgroup_members sm
      WHERE sm.subgroup_id = c.closed_audience_subgroup_id AND sm.person_id = v_me
        AND sm.left_at IS NULL
    );
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM event_attendance a
    WHERE a.event_id = p_event_id AND a.person_id = v_me AND a.status = 'present'
  );
END $$;

-- May I read the minutes of this meeting. The people who write them always
-- can. Everyone else: only once published, only if their role and status
-- let them see minutes at all, and only if they are in the audience the
-- kind of meeting names.
CREATE OR REPLACE FUNCTION can_read_minutes(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  c event_categories;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN false;
  END IF;
  IF can_write_minutes(p_event_id) THEN RETURN true; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published'
  ) THEN
    RETURN false;
  END IF;
  -- The most permissive active role, cut back by a status that says no.
  IF NOT EXISTS (
    SELECT 1 FROM group_memberships gm
    LEFT JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.person_id = v_me AND gm.group_id = e.group_id AND gm.ended_at IS NULL
      AND coalesce(rt.can_view_minutes, true)
      AND sd.override_can_view_minutes IS DISTINCT FROM false
  ) THEN
    RETURN false;
  END IF;
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  IF c.id IS NULL OR c.minutes_audience = 'group' THEN RETURN true; END IF;
  IF c.minutes_audience = 'statuses' THEN
    RETURN EXISTS (
      SELECT 1 FROM group_memberships gm
      WHERE gm.person_id = v_me AND gm.group_id = e.group_id AND gm.ended_at IS NULL
        AND gm.status_id = ANY (c.minutes_audience_status_ids)
    );
  ELSIF c.minutes_audience = 'subgroup' THEN
    RETURN EXISTS (
      SELECT 1 FROM subgroup_members sm
      WHERE sm.subgroup_id = c.minutes_audience_subgroup_id AND sm.person_id = v_me
        AND sm.left_at IS NULL
    );
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM event_attendance a
    WHERE a.event_id = p_event_id AND a.person_id = v_me AND a.status = 'present'
  );
END $$;

REVOKE ALL ON FUNCTION can_read_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_read_minutes(uuid) TO authenticated, service_role;

-- ── Attendance rate: a meeting is over at its recorded adjournment ───────────

CREATE OR REPLACE FUNCTION attendance_rate_events(p_requirement_id uuid, p_person_id uuid)
RETURNS TABLE (event_id uuid, title text, starts_at timestamptz, status text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, e.title, e.starts_at, coalesce(a.status, 'absent')
  FROM requirements r
  JOIN events e ON e.group_id = r.group_id AND e.term_id = r.term_id
  LEFT JOIN event_attendance a ON a.event_id = e.id AND a.person_id = p_person_id
  LEFT JOIN meeting_minutes m ON m.event_id = e.id
  WHERE r.id = p_requirement_id
    AND r.kind = 'attendance_rate'
    AND coalesce(e.takes_attendance, false)
    AND (r.rate_category_id IS NULL OR e.category_id = r.rate_category_id)
    -- Over: adjourned, else past its end (three hours after the start when
    -- no end is set).
    AND coalesce(m.adjourned_at, e.ends_at, e.starts_at + interval '3 hours') <= now()
    AND e.starts_at::date >= coalesce((
      SELECT min(gm.started_at) FROM group_memberships gm
      WHERE gm.group_id = r.group_id AND gm.person_id = p_person_id
    ), '-infinity'::date)
$$;

-- The adjournment changed: recount the rate requirements the event counts for.
CREATE OR REPLACE FUNCTION meeting_minutes_recount_rates()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT q.id FROM events e
    JOIN requirements q ON q.group_id = e.group_id AND q.term_id = e.term_id
    WHERE e.id = NEW.event_id AND coalesce(e.takes_attendance, false)
      AND q.kind = 'attendance_rate' AND q.stage = 'published' AND q.is_active
      AND (q.rate_category_id IS NULL OR q.rate_category_id = e.category_id)
  LOOP
    PERFORM recount_attendance_rate(r.id);
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS meeting_minutes_recount_rates ON meeting_minutes;
CREATE TRIGGER meeting_minutes_recount_rates
  AFTER INSERT OR UPDATE OF adjourned_at ON meeting_minutes
  FOR EACH ROW
  WHEN (NEW.adjourned_at IS NOT NULL)
  EXECUTE FUNCTION meeting_minutes_recount_rates();

-- ── Running the meeting ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION assert_minutes_writer(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT can_write_minutes(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who take the minutes of this meeting can do that'
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM events e JOIN event_categories c ON c.id = e.category_id
    WHERE e.id = p_event_id AND c.keeps_minutes
  ) THEN
    RAISE EXCEPTION 'Minutes are not kept for this kind of event' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published') THEN
    RAISE EXCEPTION 'These minutes are published. Take them back to a draft to change them'
      USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION assert_minutes_writer(uuid) FROM PUBLIC;

-- "Start meeting": records the call to order, once.
CREATE OR REPLACE FUNCTION start_meeting(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  PERFORM make_meeting_sections(p_event_id);
  INSERT INTO meeting_minutes (event_id, called_to_order_at, updated_by)
  VALUES (p_event_id, now(), v_me)
  ON CONFLICT (event_id) DO UPDATE
    SET called_to_order_at = now(), updated_at = now(), updated_by = v_me
    WHERE meeting_minutes.called_to_order_at IS NULL;
END $$;

REVOKE ALL ON FUNCTION start_meeting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION start_meeting(uuid) TO authenticated;

-- "End meeting": records the adjournment, once.
CREATE OR REPLACE FUNCTION end_meeting(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  UPDATE meeting_minutes
  SET adjourned_at = now(), updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id AND called_to_order_at IS NOT NULL AND adjourned_at IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'This meeting has not started, or has already ended' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION end_meeting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION end_meeting(uuid) TO authenticated;

-- Correcting the recorded times, until publication. A null adjournment
-- reopens the meeting.
CREATE OR REPLACE FUNCTION set_meeting_times(
  p_event_id uuid, p_called_to_order_at timestamptz, p_adjourned_at timestamptz
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  IF p_called_to_order_at IS NULL THEN
    RAISE EXCEPTION 'The meeting needs a start time' USING ERRCODE = '22023';
  END IF;
  IF p_called_to_order_at > now() + interval '5 minutes'
     OR p_adjourned_at > now() + interval '5 minutes' THEN
    RAISE EXCEPTION 'A recorded time cannot be in the future' USING ERRCODE = '22023';
  END IF;
  IF p_adjourned_at IS NOT NULL AND p_adjourned_at <= p_called_to_order_at THEN
    RAISE EXCEPTION 'The meeting ends after it starts' USING ERRCODE = '22023';
  END IF;
  UPDATE meeting_minutes
  SET called_to_order_at = p_called_to_order_at, adjourned_at = p_adjourned_at,
      updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id AND called_to_order_at IS NOT NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION set_meeting_times(uuid, timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_meeting_times(uuid, timestamptz, timestamptz) TO authenticated;

-- The presiding officer (or an admin) hands the note-taking of this one
-- meeting to a member, or takes it back with null.
CREATE OR REPLACE FUNCTION set_minutes_taker(p_event_id uuid, p_person_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
BEGIN
  IF NOT can_assign_minutes(p_event_id) THEN
    RAISE EXCEPTION 'Only the presiding officer can hand the minutes to someone else'
      USING ERRCODE = '42501';
  END IF;
  PERFORM assert_minutes_writer(p_event_id);
  SELECT e.group_id INTO v_group FROM events e WHERE e.id = p_event_id;
  IF p_person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.person_id = p_person_id AND gm.group_id = v_group AND gm.ended_at IS NULL
      AND sd.slug <> 'expelled'
  ) THEN
    RAISE EXCEPTION 'Choose a current member of this group' USING ERRCODE = '22023';
  END IF;
  INSERT INTO meeting_minutes (event_id, note_taker_id, updated_by)
  VALUES (p_event_id, p_person_id, get_my_person_id())
  ON CONFLICT (event_id) DO UPDATE
    SET note_taker_id = EXCLUDED.note_taker_id, updated_at = now(), updated_by = EXCLUDED.updated_by;
END $$;

REVOKE ALL ON FUNCTION set_minutes_taker(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_minutes_taker(uuid, uuid) TO authenticated;

-- ── Writing ──────────────────────────────────────────────────────────────────
-- p_sections: [{ "id": uuid, "notes": text?, "released_note": text?,
--                "items": [{ "id": uuid, "outcome": text? }] }]
-- Only the text is saved; sections and items are added, removed and
-- reordered with save_meeting_agenda. A section or item that is no longer
-- there is skipped (someone else removed it meanwhile).
CREATE OR REPLACE FUNCTION save_minutes(p_event_id uuid, p_sections jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s jsonb;
  it jsonb;
  v_text text;
  v_released text;
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Start the meeting before taking minutes' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_sections) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'The minutes could not be read' USING ERRCODE = '22023';
  END IF;
  FOR s IN SELECT value FROM jsonb_array_elements(p_sections) LOOP
    v_text := nullif(btrim(coalesce(s ->> 'notes', '')), '');
    v_released := nullif(btrim(coalesce(s ->> 'released_note', '')), '');
    IF char_length(coalesce(v_text, '')) > 10000 THEN
      RAISE EXCEPTION 'Keep the notes of a section to 10,000 characters' USING ERRCODE = '22023';
    END IF;
    IF char_length(coalesce(v_released, '')) > 2000 THEN
      RAISE EXCEPTION 'Keep what a closed section releases to 2,000 characters' USING ERRCODE = '22023';
    END IF;
    UPDATE meeting_sections ms
    SET notes = v_text,
        released_note = CASE WHEN ms.is_closed THEN v_released END
    WHERE ms.id = (s ->> 'id')::uuid AND ms.event_id = p_event_id;
    IF jsonb_typeof(s -> 'items') = 'array' THEN
      FOR it IN SELECT value FROM jsonb_array_elements(s -> 'items') LOOP
        v_text := nullif(btrim(coalesce(it ->> 'outcome', '')), '');
        IF char_length(coalesce(v_text, '')) > 4000 THEN
          RAISE EXCEPTION 'Keep what is recorded for an item to 4,000 characters' USING ERRCODE = '22023';
        END IF;
        UPDATE meeting_items mi SET outcome = v_text
        FROM meeting_sections ms
        WHERE mi.id = (it ->> 'id')::uuid AND ms.id = mi.section_id AND ms.event_id = p_event_id;
      END LOOP;
    END IF;
  END LOOP;
  UPDATE meeting_minutes SET updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id;
END $$;

REVOKE ALL ON FUNCTION save_minutes(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION save_minutes(uuid, jsonb) TO authenticated;

-- Publishing needs the adjournment time. Nothing publishes itself.
CREATE OR REPLACE FUNCTION publish_minutes(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  PERFORM assert_minutes_writer(p_event_id);
  UPDATE meeting_minutes
  SET status = 'published', published_at = now(), published_by = get_my_person_id(),
      updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id AND status = 'draft' AND adjourned_at IS NOT NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'End the meeting before publishing its minutes' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION publish_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION publish_minutes(uuid) TO authenticated;

-- Taking published minutes back to a draft, to fix them. (Approval, 21.5,
-- will lock them.)
CREATE OR REPLACE FUNCTION unpublish_minutes(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  IF NOT can_write_minutes(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who take the minutes of this meeting can do that'
      USING ERRCODE = '42501';
  END IF;
  UPDATE meeting_minutes
  SET status = 'draft', published_at = NULL, published_by = NULL,
      updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id AND status = 'published';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'These minutes are not published' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION unpublish_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION unpublish_minutes(uuid) TO authenticated;

-- ── Reading ──────────────────────────────────────────────────────────────────

-- The minutes of a meeting as the caller may see them. null when the event
-- is not the caller's to see. Without the right to read, only the state
-- comes back (so the event can say "minutes not published yet").
CREATE OR REPLACE FUNCTION get_meeting_minutes(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  c event_categories;
  m meeting_minutes;
  v_write boolean;
  v_read boolean;
  v_closed boolean;
  v_out jsonb;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN RETURN NULL; END IF;
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  SELECT * INTO m FROM meeting_minutes WHERE event_id = p_event_id;
  v_write := coalesce(c.keeps_minutes, false) AND can_write_minutes(p_event_id);
  v_read := v_write OR can_read_minutes(p_event_id);
  v_out := jsonb_build_object(
    'keeps_minutes', coalesce(c.keeps_minutes, false),
    'status', m.status,
    'called_to_order_at', m.called_to_order_at,
    'adjourned_at', m.adjourned_at,
    'published_at', m.published_at,
    'can_write', v_write,
    'can_assign', coalesce(c.keeps_minutes, false) AND can_assign_minutes(p_event_id),
    'can_read', v_read AND m.called_to_order_at IS NOT NULL
  );
  IF NOT v_read THEN RETURN v_out; END IF;

  v_closed := can_read_closed_sections(p_event_id);
  v_out := v_out || jsonb_build_object(
    'can_read_closed', v_closed,
    'publish_days', minutes_publish_days(e.group_id),
    'minutes_by', (SELECT p.title FROM positions p WHERE p.id = c.minutes_position_id),
    'note_taker', (SELECT jsonb_build_object('id', p.id, 'name', p.full_name)
                   FROM persons p WHERE p.id = m.note_taker_id),
    'published_by_name', (SELECT p.full_name FROM persons p WHERE p.id = m.published_by),
    'audience', jsonb_build_object(
      'audience', coalesce(c.minutes_audience, 'group'),
      'status_ids', to_jsonb(coalesce(c.minutes_audience_status_ids, '{}')),
      'subgroup_id', c.minutes_audience_subgroup_id
    ),
    'audience_statuses', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', sd.id, 'name', sd.name) ORDER BY sd.name)
      FROM status_definitions sd WHERE sd.id = ANY (c.minutes_audience_status_ids)
    ), '[]'::jsonb),
    'audience_subgroup', (
      SELECT jsonb_build_object('id', sg.id, 'name', sg.name)
      FROM subgroups sg WHERE sg.id = c.minutes_audience_subgroup_id
    ),
    'attendance', (
      SELECT jsonb_build_object(
        'members', count(*),
        'present', coalesce(jsonb_agg(x.full_name ORDER BY x.full_name) FILTER (WHERE x.status = 'present'), '[]'::jsonb),
        'excused', coalesce(jsonb_agg(x.full_name ORDER BY x.full_name) FILTER (WHERE x.status = 'excused'), '[]'::jsonb)
      )
      FROM (
        SELECT p.full_name, a.status
        FROM (
          SELECT DISTINCT gm.person_id
          FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
          WHERE gm.group_id = e.group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
          UNION
          SELECT a2.person_id FROM event_attendance a2 WHERE a2.event_id = p_event_id
        ) r
        JOIN persons p ON p.id = r.person_id
        LEFT JOIN event_attendance a ON a.event_id = p_event_id AND a.person_id = p.id
      ) x
    ),
    'sections', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'kind', s.kind, 'is_closed', s.is_closed,
        'hidden', s.is_closed AND NOT v_closed,
        'notes', CASE WHEN s.is_closed AND NOT v_closed THEN NULL ELSE s.notes END,
        'released_note', s.released_note,
        'items', CASE WHEN s.is_closed AND NOT v_closed THEN '[]'::jsonb ELSE coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', i.id, 'title', i.title, 'note', i.note, 'kind', i.kind, 'outcome', i.outcome
          ) ORDER BY i.position, i.created_at)
          FROM meeting_items i WHERE i.section_id = s.id
        ), '[]'::jsonb) END
      ) ORDER BY s.position)
      FROM meeting_sections s WHERE s.event_id = p_event_id
    ), '[]'::jsonb)
  );
  IF coalesce(c.keeps_minutes, false) AND can_assign_minutes(p_event_id) THEN
    v_out := v_out || jsonb_build_object('members', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', x.id, 'name', x.full_name) ORDER BY x.full_name)
      FROM (
        SELECT DISTINCT p.id, p.full_name
        FROM group_memberships gm
        JOIN status_definitions sd ON sd.id = gm.status_id
        JOIN persons p ON p.id = gm.person_id
        WHERE gm.group_id = e.group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
      ) x
    ), '[]'::jsonb));
  END IF;
  RETURN v_out;
END $$;

REVOKE ALL ON FUNCTION get_meeting_minutes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_meeting_minutes(uuid) TO authenticated;
