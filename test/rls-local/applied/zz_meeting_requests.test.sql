-- Phase 21.3c: members ask for agenda time; the presiding officer decides.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e3 '''ee000000-0000-0000-0000-000000000003'''
\set e2 '''ee000000-0000-0000-0000-000000000002'''

CREATE OR REPLACE FUNCTION t.req_hours(p_hours int) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}',
    coalesce(settings -> 'general', '{}'::jsonb) || jsonb_build_object('agenda_request_hours', p_hours))
  WHERE id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.move_event(p_event uuid, p_in interval) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE events SET starts_at = now() + p_in, ends_at = now() + p_in + interval '1 hour' WHERE id = p_event
$$;
CREATE OR REPLACE FUNCTION t.sec(p_event uuid, p_title text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM meeting_sections WHERE event_id = p_event AND title = p_title
$$;
CREATE OR REPLACE FUNCTION t.req(p_event uuid, p_title text, p_col text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT to_jsonb(r) ->> p_col FROM meeting_requests r WHERE r.event_id = p_event AND r.title = p_title
$$;

BEGIN;
SELECT t.setup_events();
SELECT t.move_event(:e3, interval '3 days');
SELECT t.ok(agenda_request_hours('6a000000-0000-0000-0000-000000000001') = 24, 'requests close 24 hours before unless the chapter says otherwise');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((get_agenda_requests(:e3) ->> 'open')::boolean AND NOT (get_agenda_requests(:e3) ->> 'can_decide')::boolean, 'a member sees that requests are open');
SELECT t.ok(get_agenda_requests(:e2) IS NULL, 'an event without minutes takes no requests');
SELECT request_agenda_time(:e3, 'topic', 'Parking behind the house', 'Three cars were towed');
SELECT request_agenda_time(:e3, 'motion', 'Buy a new grill');
SELECT t.ok(jsonb_array_length(get_agenda_requests(:e3) -> 'mine') = 2, 'the member sees their own requests');
SELECT t.ok(jsonb_array_length(get_agenda_requests(:e3) -> 'waiting') = 0, 'but not the waiting list');
SELECT t.ok(t.rows($$SELECT request_agenda_time('ee000000-0000-0000-0000-000000000003', 'speech', 'x')$$) = -1, 'a request is a report, a discussion or a motion');
SELECT t.ok(t.rows($$SELECT request_agenda_time('ee000000-0000-0000-0000-000000000003', 'topic', '  ')$$) = -1, 'and needs a title');
SELECT t.ok(t.rows($$SELECT request_agenda_time('ee000000-0000-0000-0000-000000000001', 'topic', 'Too late')$$) = -1, 'no requests for a meeting inside the closing time');
SELECT t.ok(t.rows(format('SELECT decide_agenda_request(%L, true, %L)', t.req(:e3, 'Buy a new grill', 'id'), t.sec(:e3, 'New business'))) = -1, 'a member cannot accept their own request');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(jsonb_array_length(get_agenda_requests(:e3) -> 'mine') = 0 AND jsonb_array_length(get_agenda_requests(:e3) -> 'waiting') = 0, 'another member sees none of it');
SELECT t.ok(t.rows(format('SELECT withdraw_agenda_request(%L)', t.req(:e3, 'Buy a new grill', 'id'))) = -1, 'and cannot withdraw someone else''s request');

SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_agenda_requests(:e3) IS NULL, 'an outsider gets nothing');
SELECT t.ok(t.rows($$SELECT request_agenda_time('ee000000-0000-0000-0000-000000000003', 'topic', 'Hello')$$) = -1, 'and cannot ask');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((get_agenda_requests(:e3) ->> 'can_decide')::boolean AND jsonb_array_length(get_agenda_requests(:e3) -> 'waiting') = 2, 'the presiding officer sees the waiting requests');
SELECT t.ok(get_agenda_requests(:e3) #>> '{waiting,0,name}' = 'Chapter Member', 'with who asked');
SELECT t.ok(t.rows(format('SELECT decide_agenda_request(%L, false)', t.req(:e3, 'Buy a new grill', 'id'))) = -1, 'declining needs a reason');
SELECT t.ok(t.rows(format('SELECT decide_agenda_request(%L, true, %L)', t.req(:e3, 'Buy a new grill', 'id'), t.sec(:e1, 'New business'))) = -1, 'the section must be this meeting''s');
SELECT t.ok(t.rows(format('SELECT decide_agenda_request(%L, true, %L)', t.req(:e3, 'Buy a new grill', 'id'), t.sec(:e3, 'Roll call'))) = -1, 'and not roll call');
SELECT decide_agenda_request(t.req(:e3, 'Buy a new grill', 'id')::uuid, true, t.sec(:e3, 'New business'));
SELECT t.ok(t.asecs(:e3) LIKE '%New business(Buy a new grill)%', 'accepting puts the item in the section');
SELECT t.ok(t.req(:e3, 'Buy a new grill', 'status') = 'accepted' AND t.req(:e3, 'Buy a new grill', 'item_id') IS NOT NULL, 'and marks the request accepted');
SELECT t.ok(t.rows(format('SELECT decide_agenda_request(%L, false, NULL, %L)', t.req(:e3, 'Buy a new grill', 'id'), 'no')) = -1, 'a request is answered once');
SELECT decide_agenda_request(t.req(:e3, 'Parking behind the house', 'id')::uuid, false, NULL, 'The house corporation is already on it');
SELECT t.ok(jsonb_array_length(get_agenda_requests(:e3) -> 'waiting') = 0, 'nothing is left waiting');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok((SELECT count(*) FROM jsonb_each(get_agenda_requests(:e3) -> 'requested_by') x WHERE x.value #>> '{}' = 'Chapter Member') = 1, 'everyone sees who asked for an accepted item');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(get_agenda_requests(:e3) -> 'mine') x WHERE x ->> 'status' = 'declined' AND x ->> 'decline_reason' LIKE 'The house%'), 'the member sees the answer and the reason');
SELECT t.ok(t.rows(format('SELECT withdraw_agenda_request(%L)', t.req(:e3, 'Buy a new grill', 'id'))) = -1, 'an answered request cannot be withdrawn');
SELECT request_agenda_time(:e3, 'report', 'Scholarship report');
SELECT withdraw_agenda_request(t.req(:e3, 'Scholarship report', 'id')::uuid);
SELECT t.ok(t.req(:e3, 'Scholarship report', 'id') IS NULL, 'a waiting request can be withdrawn');

-- the closing time is the chapter's
SELECT t.move_event(:e3, interval '10 hours');
SELECT t.ok(NOT (get_agenda_requests(:e3) ->> 'open')::boolean, 'ten hours before, requests are closed at the default');
SELECT t.req_hours(2);
SELECT t.ok((get_agenda_requests(:e3) ->> 'open')::boolean, 'a shorter closing time reopens them');
SELECT t.req_hours(0);
SELECT t.move_event(:e3, interval '5 minutes');
SELECT t.ok((get_agenda_requests(:e3) ->> 'open')::boolean, 'zero hours means until the meeting starts');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT start_meeting(:e3);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT request_agenda_time('ee000000-0000-0000-0000-000000000003', 'topic', 'From the floor')$$) = -1, 'once the meeting has started requests are closed');
ROLLBACK;
