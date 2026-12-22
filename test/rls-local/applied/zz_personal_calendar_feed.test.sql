-- Phase 23.1: events in the personal calendar feed.
CREATE OR REPLACE FUNCTION t.feed_token(p_person uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v uuid := gen_random_uuid(); BEGIN
  INSERT INTO notification_preferences (person_id, calendar_feed_token) VALUES (p_person, v)
  ON CONFLICT (person_id) DO UPDATE SET calendar_feed_token = v;
  RETURN v;
END $$;
-- The feed as the calendar server (service role) reads it.
CREATE OR REPLACE FUNCTION t.feed(p_token uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$ SELECT get_calendar_feed(p_token) $$;
CREATE OR REPLACE FUNCTION t.end_memberships(p_person uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE group_memberships SET ended_at = now() WHERE person_id = p_person
$$;
CREATE OR REPLACE FUNCTION t.other_group_event() RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO events (group_id, title, starts_at, created_by)
  VALUES ('6a000000-0000-0000-0000-000000000002', 'Board meeting', now() + interval '3 days', 'bb000000-0000-0000-0000-000000000001')
  RETURNING id
$$;
CREATE OR REPLACE FUNCTION t.old_event() RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO events (group_id, title, starts_at, created_by)
  VALUES ('6a000000-0000-0000-0000-000000000001', 'Last spring', now() - interval '200 days', 'bb000000-0000-0000-0000-000000000001')
  RETURNING id
$$;

BEGIN;
SELECT t.setup_events();
SELECT t.other_group_event() AS other \gset
SELECT t.old_event() AS old \gset
SELECT t.feed_token('bb000000-0000-0000-0000-000000000002') AS tok \gset
SELECT t.feed_token('bb000000-0000-0000-0000-000000000009') AS outsider_tok \gset
SELECT t.ok(t.feed(gen_random_uuid()) IS NULL AND t.feed(NULL) IS NULL, 'an unknown link gives nothing');
SELECT t.ok(t.feed(:'tok') ->> 'person_id' = 'bb000000-0000-0000-0000-000000000002', 'a link belongs to one person');
SELECT t.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(t.feed(:'tok') -> 'events') e WHERE e ->> 'id' = 'ee000000-0000-0000-0000-000000000001' AND e ->> 'org_code' IS NOT NULL AND e ->> 'group_slug' IS NOT NULL AND e ->> 'category' IS NOT NULL), 'it carries the events of their group, with where to find them in the app');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(t.feed(:'tok') -> 'events') e WHERE e ->> 'id' = :'other'), 'not the events of a group they are not in');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(t.feed(:'tok') -> 'events') e WHERE e ->> 'id' = :'old'), 'and not events from long ago');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(t.feed(:'outsider_tok') -> 'events') e WHERE e ->> 'id' = 'ee000000-0000-0000-0000-000000000001'), 'an outsider''s link has none of the chapter''s events');
SELECT t.ok(NOT (t.feed(:'tok') -> 'events' -> 0) ?| ARRAY['agenda', 'minutes', 'attendance', 'created_by'], 'only what, when and where: no agenda, minutes or attendance');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format('SELECT get_calendar_feed(%L)', :'tok')) = -1, 'a signed-in member cannot call the feed function, even with their own link');
RESET ROLE;
SELECT t.end_memberships('bb000000-0000-0000-0000-000000000002');
SELECT t.ok(jsonb_array_length(t.feed(:'tok') -> 'events') = 0, 'when someone leaves the group their link stops carrying its events');
SELECT t.feed_token('bb000000-0000-0000-0000-000000000002') AS tok2 \gset
SELECT t.ok(t.feed(:'tok') IS NULL AND t.feed(:'tok2') IS NOT NULL, 'resetting the link kills the old one');
ROLLBACK;
