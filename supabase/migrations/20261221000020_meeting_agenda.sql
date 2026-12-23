-- Phase 21.2: the agenda of a meeting (PLAN Phase 21, decisions 4, 7, 8, 12).
--
-- A meeting's agenda is an ordered list of sections, each with items. The
-- same sections are filled in as the minutes later (21.3). A new event of a
-- kind that keeps minutes starts with the sections of that kind's template.
--
-- Items can be votes: a hand-written motion, an existing poll, or a
-- requirement change waiting for approval.
--
-- Nobody reads or writes the two tables directly: what a closed section
-- holds is shown only to the people allowed to read closed sections, so
-- everything goes through the functions below.

CREATE TABLE IF NOT EXISTS meeting_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  position integer NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  kind text NOT NULL DEFAULT 'general'
    CHECK (kind IN ('roll_call', 'approval', 'reports', 'general')),
  is_closed boolean NOT NULL DEFAULT false,
  CONSTRAINT meeting_sections_closed_check CHECK (NOT is_closed OR kind = 'general')
);
CREATE INDEX IF NOT EXISTS meeting_sections_event_idx ON meeting_sections (event_id, position);

CREATE TABLE IF NOT EXISTS meeting_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES meeting_sections(id) ON DELETE CASCADE,
  position integer NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  -- topic: something to discuss. The other three are votes.
  kind text NOT NULL DEFAULT 'topic' CHECK (kind IN ('topic', 'motion', 'poll', 'proposal')),
  poll_id uuid REFERENCES polls(id) ON DELETE SET NULL,
  proposal_id uuid REFERENCES requirement_change_proposals(id) ON DELETE SET NULL,
  created_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meeting_items_section_idx ON meeting_items (section_id, position);

ALTER TABLE meeting_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meeting_sections, meeting_items FROM anon, authenticated;
GRANT ALL ON meeting_sections, meeting_items TO service_role;

-- ── Who may do what ──────────────────────────────────────────────────────────

-- The agenda is written by the people who run the event, the group's
-- presiding officer and its admins.
CREATE OR REPLACE FUNCTION can_edit_agenda(p_event_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT can_run_event(p_event_id) OR EXISTS (
    SELECT 1 FROM events e
    WHERE e.id = p_event_id AND e.group_id IN (SELECT get_my_presiding_group_ids())
  )
$$;

REVOKE ALL ON FUNCTION can_edit_agenda(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_edit_agenda(uuid) TO authenticated, service_role;

-- May I read what the closed sections of this meeting hold: the people who
-- write the agenda, and the audience its kind of meeting names (chosen
-- statuses, a subgroup, or those marked present).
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
  IF can_edit_agenda(p_event_id) THEN RETURN true; END IF;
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

REVOKE ALL ON FUNCTION can_read_closed_sections(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION can_read_closed_sections(uuid) TO authenticated, service_role;

-- ── Starting an agenda ───────────────────────────────────────────────────────

-- Gives an event the sections of its kind's template (the built-in one when
-- none is chosen). Does nothing when the event already has sections.
CREATE OR REPLACE FUNCTION make_meeting_sections(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_template uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM meeting_sections s WHERE s.event_id = p_event_id) THEN
    RETURN false;
  END IF;
  SELECT t.id INTO v_template
  FROM events e
  JOIN event_categories c ON c.id = e.category_id
  JOIN meeting_templates t ON t.id = c.minutes_template_id AND t.archived_at IS NULL
  WHERE e.id = p_event_id;
  v_template := coalesce(v_template, '00000000-0000-0000-0000-0000000000a1');
  INSERT INTO meeting_sections (event_id, position, title, kind, is_closed)
  SELECT p_event_id, ts.position, ts.title, ts.kind, ts.is_closed
  FROM meeting_template_sections ts WHERE ts.template_id = v_template;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION make_meeting_sections(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION make_meeting_sections(uuid) TO service_role;

-- A new event of a kind that keeps minutes starts with an agenda.
CREATE OR REPLACE FUNCTION events_make_agenda()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM event_categories c WHERE c.id = NEW.category_id AND c.keeps_minutes
  ) THEN
    PERFORM make_meeting_sections(NEW.id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS events_agenda ON events;
CREATE TRIGGER events_agenda
  AFTER INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION events_make_agenda();

-- Meetings already on the calendar that have not started yet.
DO $$
DECLARE e record;
BEGIN
  FOR e IN
    SELECT ev.id FROM events ev
    JOIN event_categories c ON c.id = ev.category_id AND c.keeps_minutes
    WHERE ev.starts_at > now()
  LOOP
    PERFORM make_meeting_sections(e.id);
  END LOOP;
END $$;

-- For a meeting that has none (made before its kind kept minutes).
CREATE OR REPLACE FUNCTION start_meeting_agenda(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT can_edit_agenda(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who run this meeting can change its agenda'
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM events e JOIN event_categories c ON c.id = e.category_id
    WHERE e.id = p_event_id AND c.keeps_minutes
  ) THEN
    RAISE EXCEPTION 'Minutes are not kept for this kind of event' USING ERRCODE = '22023';
  END IF;
  PERFORM make_meeting_sections(p_event_id);
END $$;

REVOKE ALL ON FUNCTION start_meeting_agenda(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION start_meeting_agenda(uuid) TO authenticated;

-- ── Saving the agenda ────────────────────────────────────────────────────────
-- p_sections, in order:
--   [{ "id": uuid?, "title": text, "is_closed": boolean,
--      "items": [{ "id": uuid?, "title": text, "note": text?, "kind": text,
--                  "poll_id": uuid?, "proposal_id": uuid? }] }]
-- A section or item with an id is kept and updated; one without is new; one
-- left out is removed. The kind of an existing section never changes and a
-- new section is a general one. Roll call stays, and stays first.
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
BEGIN
  IF NOT can_edit_agenda(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who run this meeting can change its agenda'
      USING ERRCODE = '42501';
  END IF;
  SELECT e.group_id INTO v_group FROM events e WHERE e.id = p_event_id;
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

    IF jsonb_typeof(s -> 'items') = 'array' THEN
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
  WHERE ms.id = mi.section_id AND ms.event_id = p_event_id AND mi.id <> ALL (v_keep_items);
  DELETE FROM meeting_sections ms
  WHERE ms.event_id = p_event_id AND ms.id <> ALL (v_keep_sections);
END $$;

REVOKE ALL ON FUNCTION save_meeting_agenda(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION save_meeting_agenda(uuid, jsonb) TO authenticated;

-- ── Reading ──────────────────────────────────────────────────────────────────

-- The agenda as the caller may see it. null when the event has none or the
-- caller is not in its group. The items of a closed section are left out
-- for people who may not read closed sections (`items_hidden`).
CREATE OR REPLACE FUNCTION get_meeting_agenda(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  c event_categories;
  v_closed boolean;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN RETURN NULL; END IF;
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  IF NOT EXISTS (SELECT 1 FROM meeting_sections s WHERE s.event_id = p_event_id) THEN
    RETURN jsonb_build_object(
      'exists', false,
      'can_edit', can_edit_agenda(p_event_id),
      'keeps_minutes', coalesce(c.keeps_minutes, false)
    );
  END IF;
  v_closed := can_read_closed_sections(p_event_id);
  RETURN jsonb_build_object(
    'exists', true,
    'can_edit', can_edit_agenda(p_event_id),
    'keeps_minutes', coalesce(c.keeps_minutes, false),
    'can_read_closed', v_closed,
    'closed_audience', jsonb_build_object(
      'audience', coalesce(c.closed_audience, 'present'),
      'status_ids', to_jsonb(coalesce(c.closed_audience_status_ids, '{}')),
      'subgroup_id', c.closed_audience_subgroup_id
    ),
    'closed_statuses', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', sd.id, 'name', sd.name) ORDER BY sd.name)
      FROM status_definitions sd WHERE sd.id = ANY (c.closed_audience_status_ids)
    ), '[]'::jsonb),
    'closed_subgroup', (
      SELECT jsonb_build_object('id', sg.id, 'name', sg.name)
      FROM subgroups sg WHERE sg.id = c.closed_audience_subgroup_id
    ),
    -- null = the presiding officer
    'minutes_by', (SELECT p.title FROM positions p WHERE p.id = c.minutes_position_id),
    'sections', (
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'kind', s.kind, 'is_closed', s.is_closed,
        'items_hidden', s.is_closed AND NOT v_closed,
        'items', CASE WHEN s.is_closed AND NOT v_closed THEN '[]'::jsonb ELSE coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', i.id, 'title', i.title, 'note', i.note, 'kind', i.kind,
            'poll_id', i.poll_id, 'proposal_id', i.proposal_id,
            'poll_state', (SELECT CASE WHEN p.status = 'closed' THEN 'closed' ELSE p.lifecycle END
                           FROM polls p WHERE p.id = i.poll_id),
            'proposal_status', (SELECT r.status FROM requirement_change_proposals r WHERE r.id = i.proposal_id)
          ) ORDER BY i.position, i.created_at)
          FROM meeting_items i WHERE i.section_id = s.id
        ), '[]'::jsonb) END
      ) ORDER BY s.position)
      FROM meeting_sections s WHERE s.event_id = p_event_id
    )
  );
END $$;

REVOKE ALL ON FUNCTION get_meeting_agenda(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_meeting_agenda(uuid) TO authenticated;

-- The polls and requirement changes that can be put on this meeting's
-- agenda. For the people who write it.
CREATE OR REPLACE FUNCTION get_agenda_vote_options(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
BEGIN
  IF NOT can_edit_agenda(p_event_id) THEN RETURN NULL; END IF;
  SELECT e.group_id INTO v_group FROM events e WHERE e.id = p_event_id;
  RETURN jsonb_build_object(
    'polls', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title) ORDER BY p.created_at DESC)
      FROM polls p
      WHERE p.group_id = v_group AND p.lifecycle <> 'archived' AND p.status <> 'closed'
    ), '[]'::jsonb),
    'proposals', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id,
        'title', CASE WHEN r.kind = 'publish' THEN 'Add the requirement "' || q.title || '"'
                      ELSE 'Change the requirement "' || q.title || '"' END
      ) ORDER BY r.created_at)
      FROM requirement_change_proposals r JOIN requirements q ON q.id = r.requirement_id
      WHERE r.group_id = v_group AND r.status = 'pending'
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_agenda_vote_options(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_agenda_vote_options(uuid) TO authenticated;

-- The events of a group that have an agenda, for the calendar.
CREATE OR REPLACE FUNCTION get_agenda_event_ids(p_group_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT e.id FROM events e JOIN meeting_sections s ON s.event_id = e.id
  WHERE e.group_id = p_group_id AND p_group_id IN (SELECT get_my_group_ids())
$$;

REVOKE ALL ON FUNCTION get_agenda_event_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_agenda_event_ids(uuid) TO authenticated;
