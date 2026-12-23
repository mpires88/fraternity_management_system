-- Phase 21.5b: what the approval item of a meeting is about.
-- For everyone who can see the meeting's agenda: the earlier minutes of the
-- same kind of meeting that wait for approval (so they can be read before
-- the meeting), and those that were held but not published in time (so the
-- room, and the record, know why nothing was approved). Not limited to the
-- term: the last minutes of one term wait for the first meeting of the next.

CREATE OR REPLACE FUNCTION get_minutes_waiting(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  m meeting_minutes;
  v_as_of timestamptz;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN RETURN NULL; END IF;
  SELECT * INTO m FROM meeting_minutes WHERE event_id = p_event_id;
  -- Once this meeting is adjourned, what it could not approve is fixed.
  v_as_of := coalesce(m.adjourned_at, now());
  RETURN jsonb_build_object(
    -- Still to be approved; nothing once this meeting is over.
    'waiting', CASE WHEN m.adjourned_at IS NULL THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'event_id', x.id, 'title', x.title, 'starts_at', x.starts_at,
               'can_read', can_read_minutes(x.id)
             ) ORDER BY x.starts_at)
      FROM events x JOIN meeting_minutes mm ON mm.event_id = x.id
      WHERE x.group_id = e.group_id AND x.category_id = e.category_id AND x.starts_at < e.starts_at
        AND mm.status = 'published' AND mm.approved_at IS NULL
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    -- Held, but not published by this meeting (or by now, while it is ahead).
    'not_published', coalesce((
      SELECT jsonb_agg(jsonb_build_object('event_id', x.id, 'title', x.title, 'starts_at', x.starts_at)
                       ORDER BY x.starts_at)
      FROM events x JOIN meeting_minutes mm ON mm.event_id = x.id
      WHERE x.group_id = e.group_id AND x.category_id = e.category_id AND x.starts_at < e.starts_at
        AND mm.called_to_order_at IS NOT NULL
        AND mm.approved_at IS NULL
        AND (mm.status = 'draft' OR mm.published_at > v_as_of)
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_minutes_waiting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_minutes_waiting(uuid) TO authenticated;
