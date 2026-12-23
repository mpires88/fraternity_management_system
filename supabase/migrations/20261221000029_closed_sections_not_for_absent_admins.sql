-- Closed sections: being an admin is not enough once the meeting has started.
--
-- Owner's decision, 2026-12-22: "a chapter admin cannot read the closed
-- section if they weren't in the room."
--
-- Until now everyone who could run the event or write its minutes read its
-- closed sections, which let every admin read them. From the call to order
-- on, the closed sections are read by:
--   * the closed audience the kind of meeting names (those marked present,
--     or the chosen statuses, or the chosen subgroup), and
--   * the people whose job the minutes are: the presiding officer, the
--     holder of the office that takes them, and the person handed this
--     meeting.
-- An admin outside those can still write the open sections, end the meeting
-- and publish; the closed sections stay as they are, unread.
-- Before the call to order nothing changes: the people who build the agenda
-- write its closed items.
--
-- The four functions below are as in 20261221000020/21/24 with these changes:
--   save_minutes         leaves closed sections alone for a writer who cannot read them
--   motion_for_writing   refuses a motion in a closed section to such a writer
--   save_meeting_agenda  keeps closed sections closed, with their items, for such an editor
--   set_minutes_taker    after the call to order, a meeting with a closed section is
--                        handed on only by someone who reads it (being handed the
--                        minutes opens them)
--
-- Also: get_meeting_minutes tells everyone in the group who was handed the
-- minutes of this meeting (the agenda said "the presiding officer" to a
-- member after a hand-over). Nothing else in it changes.
-- Privileges are unchanged (CREATE OR REPLACE keeps them; see 20261221000028).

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
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m
    WHERE m.event_id = p_event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    -- Before the meeting: the people who build its agenda.
    IF can_run_event(p_event_id) OR can_write_minutes(p_event_id) THEN RETURN true; END IF;
  ELSIF e.group_id IN (SELECT get_my_presiding_group_ids())
     OR c.minutes_position_id IN (SELECT get_my_position_ids())
     OR EXISTS (SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.note_taker_id = v_me)
  THEN
    -- Once it has started: the people whose job the minutes are.
    RETURN true;
  END IF;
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
  v_closed boolean;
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
  v_closed := can_read_closed_sections(p_event_id);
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
    WHERE ms.id = (s ->> 'id')::uuid AND ms.event_id = p_event_id
      AND (v_closed OR NOT ms.is_closed);
    IF jsonb_typeof(s -> 'items') = 'array' THEN
      FOR it IN SELECT value FROM jsonb_array_elements(s -> 'items') LOOP
        v_text := nullif(btrim(coalesce(it ->> 'outcome', '')), '');
        IF char_length(coalesce(v_text, '')) > 4000 THEN
          RAISE EXCEPTION 'Keep what is recorded for an item to 4,000 characters' USING ERRCODE = '22023';
        END IF;
        UPDATE meeting_items mi SET outcome = v_text
        FROM meeting_sections ms
        WHERE mi.id = (it ->> 'id')::uuid AND ms.id = mi.section_id AND ms.event_id = p_event_id
          AND (v_closed OR NOT ms.is_closed);
      END LOOP;
    END IF;
  END LOOP;
  UPDATE meeting_minutes SET updated_at = now(), updated_by = get_my_person_id()
  WHERE event_id = p_event_id;
END $$;

CREATE OR REPLACE FUNCTION motion_for_writing(p_item_id uuid, OUT event_id uuid, OUT is_closed boolean, OUT title text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
BEGIN
  SELECT s.event_id, s.is_closed, i.title, i.kind INTO event_id, is_closed, title, v_kind
  FROM meeting_items i JOIN meeting_sections s ON s.id = i.section_id
  WHERE i.id = p_item_id;
  IF event_id IS NULL THEN
    RAISE EXCEPTION 'That item is not on an agenda' USING ERRCODE = '42501';
  END IF;
  PERFORM assert_minutes_writer(event_id);
  IF is_closed AND NOT can_read_closed_sections(event_id) THEN
    RAISE EXCEPTION 'That motion is in a closed section you cannot read' USING ERRCODE = '42501';
  END IF;
  IF v_kind <> 'motion' THEN
    RAISE EXCEPTION 'That agenda item is not a motion' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m
    WHERE m.event_id = motion_for_writing.event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION save_meeting_agenda(p_event_id uuid, p_sections jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_group uuid;
  s jsonb;
  it jsonb;
  i int := 0;
  j int;
  v_section uuid;
  v_item uuid;
  v_kind text;
  v_item_kind text;
  v_title text;
  v_note text;
  v_poll uuid;
  v_proposal uuid;
  v_closed boolean;
  v_keep_sections uuid[] := '{}';
  v_keep_items uuid[] := '{}';
  -- closed sections the caller cannot read: kept as they are
  v_locked uuid[] := '{}';
BEGIN
  IF NOT can_edit_agenda(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who run this meeting can change its agenda'
      USING ERRCODE = '42501';
  END IF;
  SELECT e.group_id INTO v_group FROM events e WHERE e.id = p_event_id;
  IF NOT can_read_closed_sections(p_event_id) THEN
    SELECT coalesce(array_agg(ms.id), '{}') INTO v_locked
    FROM meeting_sections ms WHERE ms.event_id = p_event_id AND ms.is_closed;
  END IF;
  IF jsonb_typeof(p_sections) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_sections) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'An agenda has between 1 and 30 sections' USING ERRCODE = '22023';
  END IF;

  FOR s IN SELECT value FROM jsonb_array_elements(p_sections) LOOP
    i := i + 1;
    v_title := btrim(coalesce(s ->> 'title', ''));
    v_closed := coalesce((s ->> 'is_closed')::boolean, false);
    IF char_length(v_title) NOT BETWEEN 1 AND 80 THEN
      RAISE EXCEPTION 'Every section needs a title of up to 80 characters' USING ERRCODE = '22023';
    END IF;

    v_section := nullif(s ->> 'id', '')::uuid;
    IF v_section IS NOT NULL THEN
      SELECT ms.kind INTO v_kind FROM meeting_sections ms
      WHERE ms.id = v_section AND ms.event_id = p_event_id;
      IF v_kind IS NULL THEN
        RAISE EXCEPTION 'The agenda was changed by someone else. Reload and try again'
          USING ERRCODE = '40001';
      END IF;
    ELSE
      v_kind := 'general';
    END IF;
    -- It cannot be opened by someone who may not read it.
    IF v_section = ANY (v_locked) THEN v_closed := true; END IF;
    IF v_closed AND v_kind <> 'general' THEN
      RAISE EXCEPTION 'Roll call, approval of the last minutes and reports are always open'
        USING ERRCODE = '22023';
    END IF;
    IF v_kind = 'roll_call' AND i <> 1 THEN
      RAISE EXCEPTION 'Roll call comes first' USING ERRCODE = '22023';
    END IF;

    IF v_section IS NOT NULL THEN
      UPDATE meeting_sections SET position = i, title = v_title, is_closed = v_closed
      WHERE id = v_section;
    ELSE
      INSERT INTO meeting_sections (event_id, position, title, kind, is_closed)
      VALUES (p_event_id, i, v_title, 'general', v_closed)
      RETURNING id INTO v_section;
    END IF;
    v_keep_sections := v_keep_sections || v_section;

    IF jsonb_typeof(s -> 'items') = 'array' AND NOT (v_section = ANY (v_locked)) THEN
      IF jsonb_array_length(s -> 'items') > 40 THEN
        RAISE EXCEPTION 'A section has 40 items at most' USING ERRCODE = '22023';
      END IF;
      j := 0;
      FOR it IN SELECT value FROM jsonb_array_elements(s -> 'items') LOOP
        j := j + 1;
        v_title := btrim(coalesce(it ->> 'title', ''));
        v_note := nullif(btrim(coalesce(it ->> 'note', '')), '');
        v_item_kind := coalesce(it ->> 'kind', 'topic');
        v_poll := nullif(it ->> 'poll_id', '')::uuid;
        v_proposal := nullif(it ->> 'proposal_id', '')::uuid;
        IF char_length(v_title) NOT BETWEEN 1 AND 160 THEN
          RAISE EXCEPTION 'Every item needs a title of up to 160 characters' USING ERRCODE = '22023';
        END IF;
        IF char_length(coalesce(v_note, '')) > 500 THEN
          RAISE EXCEPTION 'Keep an item''s note to 500 characters' USING ERRCODE = '22023';
        END IF;
        IF v_item_kind NOT IN ('topic', 'motion', 'poll', 'proposal') THEN
          RAISE EXCEPTION 'That is not a kind of agenda item' USING ERRCODE = '22023';
        END IF;
        IF v_kind = 'roll_call' THEN
          RAISE EXCEPTION 'Roll call has no items' USING ERRCODE = '22023';
        END IF;
        IF v_item_kind <> 'poll' THEN v_poll := NULL; END IF;
        IF v_item_kind <> 'proposal' THEN v_proposal := NULL; END IF;

        v_item := nullif(it ->> 'id', '')::uuid;
        IF v_item IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM meeting_items mi JOIN meeting_sections ms ON ms.id = mi.section_id
          WHERE mi.id = v_item AND ms.event_id = p_event_id
        ) THEN
          RAISE EXCEPTION 'The agenda was changed by someone else. Reload and try again'
            USING ERRCODE = '40001';
        END IF;

        IF v_item IS NOT NULL AND EXISTS (
          SELECT 1 FROM meeting_items mi WHERE mi.id = v_item AND mi.section_id = ANY (v_locked)
        ) THEN
          RAISE EXCEPTION 'That item is in a closed section you cannot read' USING ERRCODE = '42501';
        END IF;

        -- A link is checked when it is made, not each time the agenda is saved:
        -- a poll that has since closed stays on the agenda it was voted at.
        IF v_item_kind = 'poll' AND (v_item IS NULL OR NOT EXISTS (
          SELECT 1 FROM meeting_items mi WHERE mi.id = v_item AND mi.poll_id = v_poll
        )) THEN
          IF v_poll IS NULL OR NOT EXISTS (
            SELECT 1 FROM polls p WHERE p.id = v_poll AND p.group_id = v_group
              AND p.lifecycle <> 'archived'
          ) THEN
            RAISE EXCEPTION 'Choose one of this group''s polls' USING ERRCODE = '22023';
          END IF;
        END IF;
        IF v_item_kind = 'proposal' AND (v_item IS NULL OR NOT EXISTS (
          SELECT 1 FROM meeting_items mi WHERE mi.id = v_item AND mi.proposal_id = v_proposal
        )) THEN
          IF v_proposal IS NULL OR NOT EXISTS (
            SELECT 1 FROM requirement_change_proposals r
            WHERE r.id = v_proposal AND r.group_id = v_group AND r.status = 'pending'
          ) THEN
            RAISE EXCEPTION 'Choose a requirement change that is still waiting' USING ERRCODE = '22023';
          END IF;
        END IF;

        IF v_item IS NOT NULL THEN
          UPDATE meeting_items
          SET section_id = v_section, position = j, title = v_title, note = v_note,
              kind = v_item_kind, poll_id = v_poll, proposal_id = v_proposal
          WHERE id = v_item;
        ELSE
          INSERT INTO meeting_items (section_id, position, title, note, kind, poll_id, proposal_id, created_by)
          VALUES (v_section, j, v_title, v_note, v_item_kind, v_poll, v_proposal, v_me)
          RETURNING id INTO v_item;
        END IF;
        v_keep_items := v_keep_items || v_item;
      END LOOP;
    END IF;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM meeting_sections ms
    WHERE ms.event_id = p_event_id AND ms.kind = 'roll_call' AND ms.id <> ALL (v_keep_sections)
  ) THEN
    RAISE EXCEPTION 'Roll call cannot be removed: the minutes begin with it' USING ERRCODE = '22023';
  END IF;

  DELETE FROM meeting_items mi USING meeting_sections ms
  WHERE ms.id = mi.section_id AND ms.event_id = p_event_id AND mi.id <> ALL (v_keep_items)
    AND ms.id <> ALL (v_locked);
  DELETE FROM meeting_sections ms
  WHERE ms.event_id = p_event_id AND ms.id <> ALL (v_keep_sections)
    AND ms.id <> ALL (v_locked);
END $$;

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
  -- Being handed the minutes opens the closed sections, so after the meeting
  -- has started only someone who reads them can hand the minutes on.
  IF EXISTS (SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.called_to_order_at IS NOT NULL)
     AND EXISTS (SELECT 1 FROM meeting_sections ms WHERE ms.event_id = p_event_id AND ms.is_closed)
     AND NOT can_read_closed_sections(p_event_id) THEN
    RAISE EXCEPTION 'This meeting had a closed session. Only someone who can read it can hand the minutes on'
      USING ERRCODE = '42501';
  END IF;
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
    'can_read', v_read AND m.called_to_order_at IS NOT NULL,
    -- who takes the minutes is on the agenda, which the whole group reads
    'note_taker', (SELECT jsonb_build_object('id', p.id, 'name', p.full_name)
                   FROM persons p WHERE p.id = m.note_taker_id)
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
