-- Closed sections: once the meeting has started, nobody reads them by office.
--
-- Owner's decision, 2026-12-22, on the presiding officer, the office that
-- takes the minutes and the person handed the minutes: "they need to be
-- marked present to read those sections."
--
-- 20261221000029 let those three read a closed section whether or not they
-- were in the room. From the call to order on, a closed section is now read
-- by its closed audience and nobody else: those marked present, or, for a
-- kind of meeting set up that way, the chosen statuses or subgroup. Whoever
-- takes the minutes is marked present at roll call like everyone else, and
-- writes the closed section from then on.
-- Before the call to order nothing changes: the people who build the agenda
-- write its closed items. Privileges are unchanged (see 20261221000028).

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
