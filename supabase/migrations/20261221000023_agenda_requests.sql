-- Phase 21.3c (user decisions 2026-12-22): members can ask the presiding
-- officer for time on the agenda (a report, a matter to discuss, a motion).
-- Requests close a chapter-set number of hours before the meeting.
-- The presiding officer (or an admin) accepts a request into a section or
-- declines it with a reason. Until accepted, only the member who asked and
-- those who decide see it.

CREATE TABLE IF NOT EXISTS meeting_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('report', 'topic', 'motion')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  decline_reason text CHECK (decline_reason IS NULL OR char_length(decline_reason) <= 500),
  decided_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  decided_at timestamptz,
  item_id uuid REFERENCES meeting_items(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'declined' OR decline_reason IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS meeting_requests_event_idx ON meeting_requests (event_id, status);

ALTER TABLE meeting_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meeting_requests FROM anon, authenticated;
GRANT ALL ON meeting_requests TO service_role;

-- Who asked for an item that came from a request.
ALTER TABLE meeting_items
  ADD COLUMN IF NOT EXISTS requested_by uuid REFERENCES persons(id) ON DELETE SET NULL;

-- Hours before the meeting at which requests close (0 = open until it starts).
CREATE OR REPLACE FUNCTION agenda_request_hours(p_group_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN jsonb_typeof(v) = 'number' AND v::text ~ '^[0-9]{1,3}$' AND v::text::int <= 168
        THEN v::text::int
    END
    FROM (SELECT g.settings -> 'general' -> 'agenda_request_hours' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), 24);
$$;

REVOKE ALL ON FUNCTION agenda_request_hours(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION agenda_request_hours(uuid) TO authenticated, service_role;

-- When requests for this meeting close; NULL when the meeting takes none
-- (its kind keeps no minutes).
CREATE OR REPLACE FUNCTION agenda_requests_close_at(p_event_id uuid)
RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.starts_at - make_interval(hours => agenda_request_hours(e.group_id))
  FROM events e
  JOIN event_categories c ON c.id = e.category_id
  WHERE e.id = p_event_id AND c.keeps_minutes
$$;

REVOKE ALL ON FUNCTION agenda_requests_close_at(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION agenda_requests_close_at(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION agenda_requests_open(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(now() < agenda_requests_close_at(p_event_id), false)
    AND NOT EXISTS (
      SELECT 1 FROM meeting_minutes m
      WHERE m.event_id = p_event_id AND (m.called_to_order_at IS NOT NULL OR m.status = 'published')
    )
$$;

REVOKE ALL ON FUNCTION agenda_requests_open(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION agenda_requests_open(uuid) TO authenticated;

-- A member asks for time. Returns the request's id.
CREATE OR REPLACE FUNCTION request_agenda_time(
  p_event_id uuid, p_kind text, p_title text, p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  v_title text := btrim(coalesce(p_title, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN
    RAISE EXCEPTION 'That meeting is not in one of your groups' USING ERRCODE = '42501';
  END IF;
  IF NOT agenda_requests_open(p_event_id) THEN
    RAISE EXCEPTION 'Requests for this meeting are closed' USING ERRCODE = '22023';
  END IF;
  IF p_kind NOT IN ('report', 'topic', 'motion') THEN
    RAISE EXCEPTION 'Ask for a report, a discussion or a motion' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 160 THEN
    RAISE EXCEPTION 'Give the request a title of up to 160 characters' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(v_note, '')) > 500 THEN
    RAISE EXCEPTION 'Keep the detail to 500 characters' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM meeting_requests r
      WHERE r.event_id = p_event_id AND r.person_id = v_me AND r.status = 'pending') >= 5 THEN
    RAISE EXCEPTION 'You already have 5 requests waiting for this meeting' USING ERRCODE = '22023';
  END IF;
  INSERT INTO meeting_requests (event_id, person_id, kind, title, note)
  VALUES (p_event_id, v_me, p_kind, v_title, v_note)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION request_agenda_time(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION request_agenda_time(uuid, text, text, text) TO authenticated;

-- The member takes a waiting request back.
CREATE OR REPLACE FUNCTION withdraw_agenda_request(p_request_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  DELETE FROM meeting_requests
  WHERE id = p_request_id AND person_id = get_my_person_id() AND status = 'pending';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'That request can no longer be withdrawn' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION withdraw_agenda_request(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION withdraw_agenda_request(uuid) TO authenticated;

-- The presiding officer (or an admin) accepts the request into a section, or
-- declines it with a reason. Returns who asked, for the notification.
CREATE OR REPLACE FUNCTION decide_agenda_request(
  p_request_id uuid, p_accept boolean, p_section_id uuid DEFAULT NULL, p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  r meeting_requests;
  s meeting_sections;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_item uuid;
  v_count int;
BEGIN
  SELECT * INTO r FROM meeting_requests WHERE id = p_request_id FOR UPDATE;
  IF r.id IS NULL OR v_me IS NULL OR NOT can_assign_minutes(r.event_id) THEN
    RAISE EXCEPTION 'Only the presiding officer decides what goes on the agenda' USING ERRCODE = '42501';
  END IF;
  IF r.status <> 'pending' THEN
    RAISE EXCEPTION 'That request has already been answered' USING ERRCODE = '22023';
  END IF;

  IF NOT p_accept THEN
    IF v_reason IS NULL OR char_length(v_reason) > 500 THEN
      RAISE EXCEPTION 'Give a short reason for declining (up to 500 characters)' USING ERRCODE = '22023';
    END IF;
    UPDATE meeting_requests
    SET status = 'declined', decline_reason = v_reason, decided_by = v_me, decided_at = now()
    WHERE id = r.id;
  ELSE
    IF NOT can_edit_agenda(r.event_id) THEN
      RAISE EXCEPTION 'This agenda can no longer be changed' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO s FROM meeting_sections WHERE id = p_section_id AND event_id = r.event_id;
    IF s.id IS NULL THEN
      RAISE EXCEPTION 'Choose a section of this meeting' USING ERRCODE = '22023';
    END IF;
    IF s.kind = 'roll_call' THEN
      RAISE EXCEPTION 'Roll call has no items' USING ERRCODE = '22023';
    END IF;
    SELECT count(*) INTO v_count FROM meeting_items i WHERE i.section_id = s.id;
    IF v_count >= 40 THEN
      RAISE EXCEPTION 'A section has 40 items at most' USING ERRCODE = '22023';
    END IF;
    INSERT INTO meeting_items (section_id, position, title, note, kind, created_by, requested_by)
    VALUES (s.id,
            coalesce((SELECT max(i.position) FROM meeting_items i WHERE i.section_id = s.id), 0) + 1,
            r.title, r.note, CASE WHEN r.kind = 'motion' THEN 'motion' ELSE 'topic' END,
            v_me, r.person_id)
    RETURNING id INTO v_item;
    UPDATE meeting_requests
    SET status = 'accepted', decided_by = v_me, decided_at = now(), item_id = v_item
    WHERE id = r.id;
  END IF;

  RETURN jsonb_build_object(
    'person_id', r.person_id, 'title', r.title, 'event_id', r.event_id,
    'group_id', (SELECT e.group_id FROM events e WHERE e.id = r.event_id)
  );
END $$;

REVOKE ALL ON FUNCTION decide_agenda_request(uuid, boolean, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION decide_agenda_request(uuid, boolean, uuid, text) TO authenticated;

-- What a member of the group sees of this meeting's requests: their own,
-- every waiting one if they decide, and who asked for the accepted items
-- they can see on the agenda.
CREATE OR REPLACE FUNCTION get_agenda_requests(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  v_decides boolean;
  v_closed boolean;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN NULL;
  END IF;
  IF agenda_requests_close_at(p_event_id) IS NULL THEN
    RETURN NULL;
  END IF;
  v_decides := can_assign_minutes(p_event_id);
  v_closed := can_read_closed_sections(p_event_id);
  RETURN jsonb_build_object(
    'open', agenda_requests_open(p_event_id),
    'closes_at', agenda_requests_close_at(p_event_id),
    'can_decide', v_decides,
    'mine', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', r.id, 'kind', r.kind, 'title', r.title, 'note', r.note,
               'status', r.status, 'decline_reason', r.decline_reason
             ) ORDER BY r.created_at)
      FROM meeting_requests r WHERE r.event_id = p_event_id AND r.person_id = v_me
    ), '[]'::jsonb),
    'waiting', CASE WHEN v_decides THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', r.id, 'kind', r.kind, 'title', r.title, 'note', r.note,
               'name', p.full_name, 'created_at', r.created_at
             ) ORDER BY r.created_at)
      FROM meeting_requests r JOIN persons p ON p.id = r.person_id
      WHERE r.event_id = p_event_id AND r.status = 'pending'
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'requested_by', coalesce((
      SELECT jsonb_object_agg(i.id, p.full_name)
      FROM meeting_items i
      JOIN meeting_sections s ON s.id = i.section_id
      JOIN persons p ON p.id = i.requested_by
      WHERE s.event_id = p_event_id AND (NOT s.is_closed OR v_closed)
    ), '{}'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_agenda_requests(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_agenda_requests(uuid) TO authenticated;
