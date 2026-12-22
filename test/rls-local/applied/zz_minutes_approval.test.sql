-- Phase 21.5: approval of the last minutes.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e3 '''ee000000-0000-0000-0000-000000000003'''
\set e2 '''ee000000-0000-0000-0000-000000000002'''

-- Meeting e1 held and published; the next meeting e3 started (by the Recorder).
CREATE OR REPLACE FUNCTION t.next_meeting() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.published_meeting();
  PERFORM t.login('aa000000-0000-0000-0000-000000000002');
  PERFORM start_meeting('ee000000-0000-0000-0000-000000000003');
END $$;

BEGIN;
SELECT t.next_meeting();
SELECT t.ok(t.mm(:e1, 'status') = 'published', 'the last meeting''s minutes are published');
SELECT t.ok(get_minutes_approval(:e3) #>> '{to_approve,0,event_id}' = :e1 AND jsonb_array_length(get_minutes_approval(:e3) -> 'to_approve') = 1, 'the next meeting lists them for approval');
SELECT t.ok(get_minutes_approval(:e1) ->> 'approved_at' IS NULL, 'they are not approved yet');
SELECT t.ok(t.rows('SELECT 1 FROM meeting_corrections') = -1, 'nobody reads the corrections table directly');
SELECT t.ok(t.rows(format('SELECT approve_minutes(%L, %L)', :e1, :e3)) = -1, 'minutes are approved at a later meeting, not an earlier one');
SELECT t.ok(t.rows(format('SELECT approve_minutes(%L, %L)', :e3, :e3)) = -1, 'a meeting does not approve its own minutes');
SELECT t.ok(t.rows(format('SELECT add_minutes_correction(%L, %L)', :e1, 'x')) = -1, 'no dated correction before approval');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format('SELECT approve_minutes(%L, %L)', :e3, :e1)) = -1, 'a member cannot record an approval');
SELECT t.ok(jsonb_array_length(get_minutes_approval(:e1) -> 'to_approve') = 0, 'or see what waits for approval');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT approve_minutes(:e3, :e1, 'The balance was $4,210, not $4,120.');
SELECT t.ok(t.mm(:e1, 'approval') = 'corrected' AND t.mm(:e1, 'approved_at_event_id') = :e3, 'approving with corrections is recorded');
SELECT t.ok(get_minutes_approval(:e1) #>> '{corrections,0,body}' LIKE 'The balance%' AND (get_minutes_approval(:e1) #>> '{corrections,0,at_approval}')::boolean, 'with the correction as a dated note');
SELECT t.ok(get_minutes_approval(:e3) #>> '{approved_here,0,approval}' = 'corrected' AND jsonb_array_length(get_minutes_approval(:e3) -> 'to_approve') = 0, 'the approving meeting carries it in its own record');
SELECT t.ok(t.rows(format('SELECT approve_minutes(%L, %L)', :e3, :e1)) = -1, 'minutes are approved once');
SELECT t.ok(t.rows(format('SELECT unpublish_minutes(%L)', :e1)) = -1, 'approved minutes cannot be taken back to a draft');
SELECT t.ok(t.rows(format('SELECT set_meeting_times(%L, now() - interval ''2 hours'', now() - interval ''1 hour'')', :e1)) = -1, 'or have their times changed');

SELECT unapprove_minutes(:e3, :e1);
SELECT t.ok(t.mm(:e1, 'approved_at') IS NULL AND jsonb_array_length(get_minutes_approval(:e1) -> 'corrections') = 0, 'an approval recorded by mistake can be taken back, with its correction');
SELECT approve_minutes(:e3, :e1);
SELECT t.ok(t.mm(:e1, 'approval') = 'approved', 'approved as read');
SELECT add_minutes_correction(:e1, 'The work day is April 11, not April 4.');
SELECT t.ok(jsonb_array_length(get_minutes_approval(:e1) -> 'corrections') = 1 AND NOT (get_minutes_approval(:e1) #>> '{corrections,0,at_approval}')::boolean, 'a later correction is added as a dated note');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_approval(:e1) ->> 'approval' = 'approved' AND get_minutes_approval(:e1) #>> '{corrections,0,body}' LIKE 'The work day%', 'readers see the approval and the correction');
SELECT t.ok(t.rows(format('SELECT add_minutes_correction(%L, %L)', :e1, 'Mine')) = -1, 'a member cannot add a correction');
SELECT t.ok(get_minutes_approval(:e3) IS NULL, 'the draft of the approving meeting tells a member nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_minutes_approval(:e1) IS NULL, 'an outsider gets nothing');

-- once the approving meeting is published, the approval is fixed
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.backdate_start(:e3);
SELECT end_meeting(:e3);
SELECT publish_minutes(:e3);
SELECT t.ok(t.rows(format('SELECT unapprove_minutes(%L, %L)', :e3, :e1)) = -1, 'the approval is fixed once that meeting''s minutes are published');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_minutes_approval(:e3) #>> '{approved_here,0,event_id}' = :e1, 'and its readers see which minutes were approved there');
ROLLBACK;
