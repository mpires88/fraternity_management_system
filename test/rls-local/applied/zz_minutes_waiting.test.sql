-- Phase 21.5b: what waits for approval, as the agenda shows it.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e3 '''ee000000-0000-0000-0000-000000000003'''

BEGIN;
SELECT t.adjourned_meeting();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_waiting(:e3) #>> '{not_published,0,event_id}' = :e1 AND jsonb_array_length(get_minutes_waiting(:e3) -> 'waiting') = 0, 'a draft from the last meeting is shown as not published, not as waiting');
SELECT t.ok(jsonb_array_length(get_minutes_waiting(:e1) -> 'not_published') = 0, 'a meeting does not wait on itself');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_minutes_waiting(:e3) IS NULL, 'an outsider gets nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT publish_minutes(:e1);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_waiting(:e3) #>> '{waiting,0,event_id}' = :e1 AND (get_minutes_waiting(:e3) #>> '{waiting,0,can_read}')::boolean AND jsonb_array_length(get_minutes_waiting(:e3) -> 'not_published') = 0, 'once published, members see them on the next agenda and can read them');
SELECT t.minutes_audience('present');
SELECT t.ok(NOT (get_minutes_waiting(:e3) #>> '{waiting,0,can_read}')::boolean, 'someone who may not read them is not offered the link');
SELECT t.minutes_audience('group');
-- across terms: nothing here depends on the term
SELECT t.move_event(:e3, interval '200 days');
SELECT t.ok(get_minutes_waiting(:e3) #>> '{waiting,0,event_id}' = :e1, 'they still wait at a meeting months later');
ROLLBACK;

-- the next meeting is held while the last one's minutes are a draft
BEGIN;
SELECT t.adjourned_meeting();
SELECT start_meeting(:e3);
SELECT t.backdate_start(:e3);
SELECT end_meeting(:e3);
SELECT t.adjourned_ago(:e3, interval '1 hour');
SELECT publish_minutes(:e1);
SELECT publish_minutes(:e3);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_waiting(:e3) #>> '{not_published,0,event_id}' = :e1 AND jsonb_array_length(get_minutes_waiting(:e3) -> 'waiting') = 0, 'its record keeps saying the earlier minutes were not published in time');
ROLLBACK;
