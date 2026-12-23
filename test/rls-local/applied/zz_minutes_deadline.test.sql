-- Phase 21.6: the publishing deadline, its reminders, and who reads published minutes.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set p1 'bb000000-0000-0000-0000-000000000001'
\set p2 'bb000000-0000-0000-0000-000000000002'

CREATE OR REPLACE FUNCTION t.adjourned_ago(p_event uuid, p_ago interval) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE meeting_minutes SET called_to_order_at = now() - p_ago - interval '1 hour', adjourned_at = now() - p_ago WHERE event_id = p_event
$$;
-- The daily run, as "person:kind" sorted.
CREATE OR REPLACE FUNCTION t.remind() RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT coalesce(string_agg(right(person_id::text, 1) || ':' || kind, ',' ORDER BY person_id, kind), '') FROM run_minutes_reminders()
$$;
CREATE OR REPLACE FUNCTION t.overdue_reminded_ago(p_event uuid, p_ago interval) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE meeting_minutes SET overdue_reminded_at = now() - p_ago WHERE event_id = p_event
$$;
CREATE OR REPLACE FUNCTION t.publish_days(p_days int) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb) || jsonb_build_object('general', coalesce(settings -> 'general', '{}'::jsonb)), '{general,minutes_publish_days}', to_jsonb(p_days))
  WHERE id = '6a000000-0000-0000-0000-000000000001'
$$;
-- Meeting e1 held by the Recorder and adjourned, its minutes still a draft.
CREATE OR REPLACE FUNCTION t.adjourned_meeting(p_recorder boolean DEFAULT true) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.setup_events();
  IF p_recorder THEN PERFORM t.recorder(); END IF;
  PERFORM t.login(CASE WHEN p_recorder THEN 'aa000000-0000-0000-0000-000000000002' ELSE 'aa000000-0000-0000-0000-000000000001' END::uuid);
  PERFORM start_meeting('ee000000-0000-0000-0000-000000000001');
  PERFORM t.backdate_start('ee000000-0000-0000-0000-000000000001');
  PERFORM end_meeting('ee000000-0000-0000-0000-000000000001');
END $$;

BEGIN;
SELECT t.adjourned_meeting();
SELECT t.ok(t.rows('SELECT run_minutes_reminders()') = -1, 'a signed-in member cannot run the reminders');
SELECT t.ok(t.remind() = '', 'nothing is sent while the deadline is far off');
SELECT t.ok((get_minutes_deadline(:e1) ->> 'due_at')::timestamptz > now() + interval '2 days' AND NOT (get_minutes_deadline(:e1) ->> 'passed_on')::boolean, 'the note-taker sees when the draft is due');
SELECT t.adjourned_ago(:e1, interval '2 days 12 hours');
SELECT t.ok(t.remind() = '2:due_soon', 'a day before the deadline the note-taker is reminded');
SELECT t.ok(t.remind() = '', 'once');
SELECT t.adjourned_ago(:e1, interval '4 days');
SELECT t.ok((get_minutes_deadline(:e1) ->> 'passed_on')::boolean AND get_minutes_deadline(:e1) #>> '{presiding,0}' IS NOT NULL, 'past the deadline the note-taker is told the draft has passed on, and to whom');
SELECT t.ok(t.remind() = '1:passed_on,2:told', 'the presiding officer is handed the draft and the note-taker told');
SELECT t.ok(t.mm(:e1, 'status') = 'draft', 'nothing publishes itself');
SELECT t.ok(t.remind() = '', 'the next day nothing more is sent');
SELECT t.overdue_reminded_ago(:e1, interval '3 days 1 hour');
SELECT t.ok(t.remind() = '1:overdue,2:overdue', 'every three days both are reminded');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_deadline(:e1) IS NULL, 'a member is told nothing about the deadline');
SELECT t.ok(t.rows(format('SELECT minutes_reader_ids(%L)', :e1)) = 0, 'or who the readers are');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format('SELECT minutes_reader_ids(%L)', :e1)) = 0, 'a draft has no readers');
SELECT publish_minutes(:e1);
SELECT t.overdue_reminded_ago(:e1, interval '10 days');
SELECT t.ok(t.remind() = '', 'published minutes are not chased');
SELECT t.ok(EXISTS (SELECT 1 FROM minutes_reader_ids(:e1) x WHERE x = :'p1') AND NOT EXISTS (SELECT 1 FROM minutes_reader_ids(:e1) x WHERE x = 'bb000000-0000-0000-0000-000000000009'), 'the readers of published minutes are the group, not outsiders');
ROLLBACK;

BEGIN;
SELECT t.adjourned_meeting();
SELECT t.minutes_audience('present');
SELECT publish_minutes(:e1);
SELECT t.ok(t.rows(format('SELECT minutes_reader_ids(%L)', :e1)) = (SELECT count(*) FROM event_attendance WHERE event_id = :e1 AND status = 'present'), 'minutes for those present are announced to those present only');
ROLLBACK;

BEGIN;
SELECT t.adjourned_meeting(false);
SELECT t.adjourned_ago(:e1, interval '4 days');
SELECT t.ok(t.remind() = '1:overdue', 'a presiding officer who took the minutes is reminded they are overdue');
ROLLBACK;

BEGIN;
SELECT t.adjourned_meeting();
SELECT t.publish_days(0);
SELECT t.adjourned_ago(:e1, interval '40 days');
SELECT t.ok(t.remind() = '' AND get_minutes_deadline(:e1) ->> 'due_at' IS NULL, 'with no deadline set nobody is chased');
SELECT t.publish_days(7);
SELECT t.adjourned_ago(:e1, interval '6 days 2 hours');
SELECT t.ok(t.remind() = '2:due_soon', 'the deadline follows the chapter setting');
ROLLBACK;

BEGIN;  -- nothing of Phase 21 is callable with the public key (20261221000028)
SELECT t.ok((SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname ~ '(meeting|minutes|agenda|motion)' AND has_function_privilege('anon', p.oid, 'execute')) = 0,
  'no meeting function can be called without signing in');
SELECT t.ok(NOT has_function_privilege('authenticated', 'run_minutes_reminders()', 'execute')
  AND NOT has_function_privilege('authenticated', 'presiding_officer_ids(uuid)', 'execute')
  AND NOT has_function_privilege('authenticated', 'assert_minutes_writer(uuid)', 'execute'),
  'the internal ones are closed to signed-in people too');
SELECT t.ok(has_function_privilege('authenticated', 'get_meeting_minutes(uuid)', 'execute')
  AND has_function_privilege('service_role', 'run_minutes_reminders()', 'execute'),
  'the app and the daily run keep their access');
ROLLBACK;
