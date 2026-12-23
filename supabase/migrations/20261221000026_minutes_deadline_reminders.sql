-- Phase 21.6: the publishing deadline (decision 11).
-- The note-taker has minutes_publish_days after adjournment to publish.
-- A day before, they are reminded. When the deadline passes the draft
-- passes to the presiding officer to finish and publish; reminders then
-- repeat every three days until it is published. Nothing publishes itself.
-- Also: who to tell when minutes are published.

ALTER TABLE meeting_minutes
  ADD COLUMN IF NOT EXISTS due_reminded_at timestamptz,
  ADD COLUMN IF NOT EXISTS passed_on_at timestamptz,
  ADD COLUMN IF NOT EXISTS overdue_reminded_at timestamptz;

-- Current members of the group who hold the office now.
CREATE OR REPLACE FUNCTION position_holder_ids(p_position_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pa.person_id
  FROM position_assignments pa
  WHERE pa.position_id = p_position_id AND pa.term_end IS NULL
    AND is_person_in_group(pa.person_id, pa.group_id)
$$;

REVOKE ALL ON FUNCTION position_holder_ids(uuid) FROM PUBLIC;

-- The group's presiding officer(s).
CREATE OR REPLACE FUNCTION presiding_officer_ids(p_group_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT h
  FROM positions p, LATERAL position_holder_ids(p.id) h
  WHERE p.group_id = p_group_id AND p.is_presiding_officer IS TRUE
$$;

REVOKE ALL ON FUNCTION presiding_officer_ids(uuid) FROM PUBLIC;

-- Who takes this meeting's minutes: the member it was handed to, else the
-- holders of the office its kind names, else the presiding officer.
CREATE OR REPLACE FUNCTION minutes_note_taker_ids(p_event_id uuid)
RETURNS SETOF uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  v_taker uuid;
  v_position uuid;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  SELECT m.note_taker_id INTO v_taker FROM meeting_minutes m WHERE m.event_id = p_event_id;
  IF v_taker IS NOT NULL AND is_person_in_group(v_taker, e.group_id) THEN
    RETURN NEXT v_taker;
    RETURN;
  END IF;
  SELECT c.minutes_position_id INTO v_position FROM event_categories c WHERE c.id = e.category_id;
  IF v_position IS NOT NULL AND EXISTS (SELECT 1 FROM position_holder_ids(v_position)) THEN
    RETURN QUERY SELECT position_holder_ids(v_position);
    RETURN;
  END IF;
  RETURN QUERY SELECT presiding_officer_ids(e.group_id);
END $$;

REVOKE ALL ON FUNCTION minutes_note_taker_ids(uuid) FROM PUBLIC;

-- When the draft is due; NULL without an adjournment or with no deadline.
CREATE OR REPLACE FUNCTION minutes_due_at(p_event_id uuid)
RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN minutes_publish_days(e.group_id) > 0
              THEN m.adjourned_at + make_interval(days => minutes_publish_days(e.group_id)) END
  FROM meeting_minutes m JOIN events e ON e.id = m.event_id
  WHERE m.event_id = p_event_id
$$;

REVOKE ALL ON FUNCTION minutes_due_at(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION minutes_due_at(uuid) TO authenticated, service_role;

-- The daily run. Returns who to tell and why; marks what it returned so the
-- same reminder is not sent twice. Service role only.
--   due_soon   the note-taker, within a day of the deadline (once)
--   passed_on  the presiding officer, when the deadline passes (once); if
--              the presiding officer was the note-taker they get 'overdue'
--   told       the note-taker, that the draft has passed on (once)
--   overdue    presiding officer and note-taker, every three days after
CREATE OR REPLACE FUNCTION run_minutes_reminders()
RETURNS TABLE (event_id uuid, group_id uuid, title text, person_id uuid, kind text)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_due timestamptz;
  v_takers uuid[];
  v_presiding uuid[];
BEGIN
  FOR r IN
    SELECT m.event_id AS eid, e.group_id AS gid, e.title AS etitle,
           m.due_reminded_at, m.passed_on_at, m.overdue_reminded_at
    FROM meeting_minutes m JOIN events e ON e.id = m.event_id
    WHERE m.status = 'draft' AND m.adjourned_at IS NOT NULL
    FOR UPDATE OF m
  LOOP
    v_due := minutes_due_at(r.eid);
    CONTINUE WHEN v_due IS NULL;
    SELECT coalesce(array_agg(x), '{}') INTO v_takers FROM minutes_note_taker_ids(r.eid) x;
    SELECT coalesce(array_agg(x), '{}') INTO v_presiding FROM presiding_officer_ids(r.gid) x;

    IF now() < v_due THEN
      IF r.due_reminded_at IS NULL AND now() >= v_due - interval '1 day' THEN
        UPDATE meeting_minutes SET due_reminded_at = now() WHERE meeting_minutes.event_id = r.eid;
        RETURN QUERY SELECT r.eid, r.gid, r.etitle, x, 'due_soon'::text FROM unnest(v_takers) x;
      END IF;
    ELSIF r.passed_on_at IS NULL THEN
      UPDATE meeting_minutes SET passed_on_at = now(), overdue_reminded_at = now()
      WHERE meeting_minutes.event_id = r.eid;
      RETURN QUERY
        SELECT r.eid, r.gid, r.etitle, x,
               CASE WHEN x = ANY (v_takers) THEN 'overdue' ELSE 'passed_on' END
        FROM unnest(v_presiding) x;
      RETURN QUERY
        SELECT r.eid, r.gid, r.etitle, x, 'told'::text
        FROM unnest(v_takers) x WHERE NOT x = ANY (v_presiding);
    ELSIF r.overdue_reminded_at IS NULL OR r.overdue_reminded_at <= now() - interval '3 days' THEN
      UPDATE meeting_minutes SET overdue_reminded_at = now() WHERE meeting_minutes.event_id = r.eid;
      RETURN QUERY
        SELECT DISTINCT r.eid, r.gid, r.etitle, x, 'overdue'::text
        FROM unnest(v_presiding || v_takers) x;
    END IF;
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION run_minutes_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION run_minutes_reminders() TO service_role;

-- Reopening a meeting or publishing starts the clock afresh.
CREATE OR REPLACE FUNCTION meeting_minutes_reset_reminders()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.adjourned_at IS DISTINCT FROM OLD.adjourned_at THEN
    NEW.due_reminded_at := NULL;
    NEW.passed_on_at := NULL;
    NEW.overdue_reminded_at := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS meeting_minutes_reset_reminders ON meeting_minutes;
CREATE TRIGGER meeting_minutes_reset_reminders
  BEFORE UPDATE OF adjourned_at ON meeting_minutes
  FOR EACH ROW EXECUTE FUNCTION meeting_minutes_reset_reminders();

-- Where the deadline stands, for whoever writes the minutes.
CREATE OR REPLACE FUNCTION get_minutes_deadline(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m meeting_minutes;
  v_due timestamptz;
BEGIN
  IF NOT can_write_minutes(p_event_id) THEN RETURN NULL; END IF;
  SELECT * INTO m FROM meeting_minutes WHERE event_id = p_event_id;
  v_due := minutes_due_at(p_event_id);
  RETURN jsonb_build_object(
    'due_at', v_due,
    -- The draft passes on when the deadline does, whether or not the daily
    -- run has got to it yet.
    'passed_on', m.status = 'draft' AND v_due IS NOT NULL AND now() >= v_due,
    'presiding', coalesce((
      SELECT jsonb_agg(p.full_name ORDER BY p.full_name)
      FROM persons p
      WHERE p.id IN (SELECT presiding_officer_ids(e.group_id) FROM events e WHERE e.id = p_event_id)
    ), '[]'::jsonb),
    'i_preside', can_assign_minutes(p_event_id)
  );
END $$;

REVOKE ALL ON FUNCTION get_minutes_deadline(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_minutes_deadline(uuid) TO authenticated;

-- Who can read these published minutes: the same rule as can_read_minutes,
-- for everyone at once. For whoever writes the minutes (to tell the
-- readers), and the service role.
CREATE OR REPLACE FUNCTION minutes_reader_ids(p_event_id uuid)
RETURNS SETOF uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  c event_categories;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT can_write_minutes(p_event_id) THEN
    RETURN;
  END IF;
  SELECT * INTO e FROM events WHERE id = p_event_id;
  SELECT * INTO c FROM event_categories WHERE id = e.category_id;
  IF e.id IS NULL OR NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.status = 'published'
  ) THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT DISTINCT gm.person_id
    FROM group_memberships gm
    LEFT JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = e.group_id AND gm.ended_at IS NULL
      AND is_person_in_group(gm.person_id, e.group_id)
      AND coalesce(rt.can_view_minutes, true)
      AND sd.override_can_view_minutes IS DISTINCT FROM false
      AND CASE coalesce(c.minutes_audience, 'group')
            WHEN 'group' THEN true
            WHEN 'statuses' THEN EXISTS (
              SELECT 1 FROM group_memberships g2
              WHERE g2.person_id = gm.person_id AND g2.group_id = e.group_id AND g2.ended_at IS NULL
                AND g2.status_id = ANY (c.minutes_audience_status_ids))
            WHEN 'subgroup' THEN EXISTS (
              SELECT 1 FROM subgroup_members sm
              WHERE sm.subgroup_id = c.minutes_audience_subgroup_id
                AND sm.person_id = gm.person_id AND sm.left_at IS NULL)
            ELSE EXISTS (
              SELECT 1 FROM event_attendance a
              WHERE a.event_id = p_event_id AND a.person_id = gm.person_id AND a.status = 'present')
          END;
END $$;

REVOKE ALL ON FUNCTION minutes_reader_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION minutes_reader_ids(uuid) TO authenticated, service_role;
