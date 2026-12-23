-- Phase 23.1: events in the personal calendar feed.
-- Each person has a private link (notification_preferences.
-- calendar_feed_token) that Google Calendar, Apple Calendar and Outlook
-- can subscribe to. It carried only requirement deadlines; it now carries
-- the events of every group the person is currently in: what, when, where
-- and a link back to the app. Nothing else leaves the app this way: no
-- agenda, minutes, attendance or votes.
--
-- The link is the only secret, so the calendar server reads it with the
-- service role and this function decides what that person may see.

CREATE OR REPLACE FUNCTION get_calendar_feed(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_person uuid;
BEGIN
  IF p_token IS NULL THEN RETURN NULL; END IF;
  SELECT np.person_id INTO v_person
  FROM notification_preferences np WHERE np.calendar_feed_token = p_token;
  IF v_person IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'person_id', v_person,
    'events', coalesce((
      SELECT jsonb_agg(x.row ORDER BY x.starts_at, x.id)
      FROM (
        SELECT e.starts_at, e.id, jsonb_build_object(
                 'id', e.id, 'title', e.title, 'description', e.description,
                 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'location', e.location,
                 'updated_at', e.updated_at,
                 'category', c.name,
                 'group_name', g.name, 'group_slug', g.slug, 'is_primary', g.is_primary,
                 'org_name', o.name, 'org_code', o.code
               ) AS row
        FROM events e
        JOIN groups g ON g.id = e.group_id
        JOIN organizations o ON o.id = g.organization_id
        LEFT JOIN event_categories c ON c.id = e.category_id
        WHERE is_person_in_group(v_person, e.group_id)
          AND e.starts_at >= now() - interval '60 days'
          AND e.starts_at <= now() + interval '2 years'
        ORDER BY e.starts_at, e.id
        LIMIT 1500
      ) x
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_calendar_feed(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_calendar_feed(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION get_calendar_feed(uuid) TO service_role;
