-- Phase 21.3: minutes. Chapter: admin and presiding officer = person 1
-- (aa…01); Recorder = person 2 (aa…02) after t.recorder(); person 3
-- (aa…03, status Alumni Brother, limited role) is the ordinary reader;
-- outsider = aa…09. e1 is a chapter meeting going on now.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e2 '''ee000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
CREATE OR REPLACE FUNCTION t.recorder() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-0000000000e1','6a000000-0000-0000-0000-000000000001','Recorder','recorder');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-0000000000e1','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  UPDATE event_categories SET minutes_position_id = '1a000000-0000-0000-0000-0000000000e1' WHERE id = t.cat('chapter_meeting');
$$;
CREATE OR REPLACE FUNCTION t.mm(p_event uuid, p_col text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v text; BEGIN
  EXECUTE format('SELECT %I::text FROM meeting_minutes WHERE event_id = $1', p_col) INTO v USING p_event;
  RETURN v;
END $$;
-- The minutes as save_minutes takes them: the same note on every section, an outcome on every item.
CREATE OR REPLACE FUNCTION t.notes(p_event uuid, p_note text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$
  SELECT jsonb_agg(jsonb_build_object('id', s.id, 'notes', p_note || ' ' || s.title, 'released_note', 'Released ' || s.title,
    'items', coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'outcome', 'Outcome ' || i.title)) FROM meeting_items i WHERE i.section_id = s.id), '[]'::jsonb)))
  FROM meeting_sections s WHERE s.event_id = p_event
$$;
CREATE OR REPLACE FUNCTION t.minutes_audience(p_audience text, p_statuses uuid[] DEFAULT '{}') RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE event_categories SET minutes_audience = p_audience, minutes_audience_status_ids = p_statuses WHERE id = t.cat('chapter_meeting')
$$;
CREATE OR REPLACE FUNCTION t.no_minutes_for(p_what text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF p_what = 'status' THEN
    UPDATE status_definitions SET override_can_view_minutes = false WHERE id = '5a000000-0000-0000-0000-000000000002';
  ELSIF p_what = 'role' THEN
    UPDATE role_types SET can_view_minutes = false WHERE id = '7a000000-0000-0000-0000-000000000012';
  ELSE
    UPDATE status_definitions SET override_can_view_minutes = NULL WHERE id = '5a000000-0000-0000-0000-000000000002';
    UPDATE role_types SET can_view_minutes = true WHERE id = '7a000000-0000-0000-0000-000000000012';
  END IF;
END $$;
-- A whole meeting: closed section with an item, started, noted, ended, published.
CREATE OR REPLACE FUNCTION t.published_meeting() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.setup_events();
  PERFORM t.recorder();
  PERFORM t.login('aa000000-0000-0000-0000-000000000001');
  PERFORM save_meeting_agenda('ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'New business', '[{"title":"Candidate review","kind":"topic"}]', true));
  PERFORM save_meeting_agenda('ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Old business', '[{"title":"Grill","kind":"motion"}]'));
  PERFORM t.login('aa000000-0000-0000-0000-000000000002');
  PERFORM start_meeting('ee000000-0000-0000-0000-000000000001');
  -- the Recorder is in the room: a closed section is written by someone who is
  PERFORM t.mark_present('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002');
  PERFORM save_minutes('ee000000-0000-0000-0000-000000000001', t.notes('ee000000-0000-0000-0000-000000000001', 'Notes on'));
  PERFORM t.backdate_start('ee000000-0000-0000-0000-000000000001');
  PERFORM end_meeting('ee000000-0000-0000-0000-000000000001');
  PERFORM publish_minutes('ee000000-0000-0000-0000-000000000001');
END $$;
CREATE OR REPLACE FUNCTION t.late_setting(p_counts boolean) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}',
    coalesce(settings -> 'general', '{}'::jsonb) || jsonb_build_object('late_counts_as_present', p_counts))
  WHERE id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.backdate_start(p_event uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE meeting_minutes SET called_to_order_at = now() - interval '1 hour' WHERE event_id = p_event
$$;

BEGIN;  -- starting and writing
SELECT t.setup_events();
SELECT t.recorder();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows('SELECT 1 FROM meeting_minutes') = -1, 'nobody reads the minutes table directly');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_write')::boolean AND NOT (get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'a member cannot write, and there is nothing to read yet');
SELECT t.ok(t.rows('SELECT start_meeting(''ee000000-0000-0000-0000-000000000001'')') = -1, 'a member cannot start the meeting');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_meeting_minutes(:e1) IS NULL, 'an outsider gets nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_write')::boolean AND NOT (get_meeting_minutes(:e1) ->> 'can_assign')::boolean, 'the Recorder can write but not hand over');
SELECT t.ok(NOT (get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'but not change the agenda before the meeting: that is the presiding officer''s');
SELECT t.ok(jsonb_array_length(get_event_roster(:e1) -> 'members') = 3, 'and take the roll call');
SELECT t.ok(get_event_roster(:e2) IS NULL, 'but not the attendance of an event without minutes');
SELECT t.ok(t.rows(format('SELECT save_minutes(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.notes('ee000000-0000-0000-0000-000000000001', 'x'))) = -1, 'no notes before the meeting starts');
SELECT t.ok(t.rows('SELECT start_meeting(''ee000000-0000-0000-0000-000000000002'')') = -1, 'no meeting where minutes are not kept');
SELECT start_meeting(:e1);
SELECT t.ok(t.mm(:e1, 'called_to_order_at') IS NOT NULL AND t.mm(:e1, 'status') = 'draft', 'starting records the call to order');
SELECT t.ok((get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'once the meeting has started the Recorder can change the agenda');
SELECT t.backdate_start(:e1);
SELECT start_meeting(:e1);
SELECT t.ok(t.mm(:e1, 'called_to_order_at')::timestamptz < now() - interval '30 minutes', 'starting twice keeps the first time');
SELECT save_minutes(:e1, t.notes(:e1, 'Notes on'));
SELECT t.ok(get_meeting_minutes(:e1) #>> '{sections,3,notes}' = 'Notes on Old business', 'the Recorder saves and reads the draft');
SELECT t.ok(get_meeting_minutes(:e1) #>> '{sections,3,released_note}' IS NULL, 'an open section releases nothing');
SELECT t.ok(t.rows('SELECT publish_minutes(''ee000000-0000-0000-0000-000000000001'')') = -1, 'no publishing before the meeting ends');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_meeting_minutes(:e1) -> 'sections' IS NULL AND get_meeting_minutes(:e1) ->> 'status' = 'draft', 'a member sees that there is a draft, not what is in it');
SELECT t.ok(t.rows(format('SELECT save_minutes(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.notes('ee000000-0000-0000-0000-000000000001', 'x'))) = -1, 'and cannot write in it');
SELECT t.ok(t.rows('SELECT end_meeting(''ee000000-0000-0000-0000-000000000001'')') = -1, 'or end the meeting');
ROLLBACK;

BEGIN;  -- the recorded times
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('SELECT end_meeting(''ee000000-0000-0000-0000-000000000001'')') = -1, 'a meeting that has not started cannot end');
SELECT start_meeting(:e1);
SELECT t.ok(t.rows($$SELECT set_meeting_times('ee000000-0000-0000-0000-000000000001', now() + interval '1 hour', NULL)$$) = -1, 'a time in the future is refused');
SELECT t.ok(t.rows($$SELECT set_meeting_times('ee000000-0000-0000-0000-000000000001', now() - interval '1 hour', now() - interval '2 hours')$$) = -1, 'so is an end before the start');
SELECT set_meeting_times(:e1, now() - interval '2 hours', now() - interval '1 hour');
SELECT t.ok(t.mm(:e1, 'adjourned_at') IS NOT NULL, 'both times can be corrected');
SELECT t.ok(t.rows('SELECT end_meeting(''ee000000-0000-0000-0000-000000000001'')') = -1, 'a meeting ends once');
SELECT set_meeting_times(:e1, now() - interval '2 hours', NULL);
SELECT t.ok(t.mm(:e1, 'adjourned_at') IS NULL, 'clearing the adjournment reopens the meeting');
SELECT end_meeting(:e1);
SELECT publish_minutes(:e1);
SELECT t.ok(t.rows($$SELECT set_meeting_times('ee000000-0000-0000-0000-000000000001', now() - interval '2 hours', now() - interval '1 hour')$$) = -1, 'times are fixed once published');
ROLLBACK;

BEGIN;  -- published minutes and their readers
SELECT t.published_meeting();
SELECT t.ok(t.mm(:e1, 'status') = 'published' AND t.mm(:e1, 'published_by') = 'bb000000-0000-0000-0000-000000000002', 'the Recorder publishes');
SELECT t.ok(t.rows(format('SELECT save_minutes(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.notes('ee000000-0000-0000-0000-000000000001', 'x'))) = -1, 'published minutes cannot be written in');
SELECT t.ok(NOT (get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'and their agenda is closed to changes');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001'))) = -1, 'for the Recorder');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001'))) = -1, 'and for an admin');
SELECT t.ok((get_meeting_minutes(:e1) #>> '{sections,4,hidden}')::boolean AND get_meeting_minutes(:e1) #>> '{sections,4,notes}' IS NULL, 'an admin and presiding officer who was not in the room does not read the closed section');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'a member reads published minutes');
SELECT t.ok(get_meeting_minutes(:e1) #>> '{sections,3,notes}' = 'Notes on Old business' AND get_meeting_minutes(:e1) #>> '{sections,3,items,0,outcome}' = 'Outcome Grill', 'with notes and outcomes');
SELECT t.ok((get_meeting_minutes(:e1) #>> '{sections,4,hidden}')::boolean AND get_meeting_minutes(:e1) #>> '{sections,4,notes}' IS NULL AND jsonb_array_length(get_meeting_minutes(:e1) #> '{sections,4,items}') = 0, 'a closed section keeps its notes and items back');
SELECT t.ok(get_meeting_minutes(:e1) #>> '{sections,4,released_note}' = 'Released New business', 'but shows what was released');
SELECT t.ok(get_meeting_minutes(:e1) -> 'members' IS NULL, 'the member list for handing over is not sent to a reader');
SELECT t.mark_present(:e1, :p3);
SELECT t.ok(get_meeting_minutes(:e1) #>> '{sections,4,notes}' = 'Notes on New business', 'someone who was present reads the closed section');
SELECT t.ok(get_meeting_minutes(:e1) #>> '{attendance,present,0}' = 'Chapter Alumnus' AND (get_meeting_minutes(:e1) #>> '{attendance,members}')::int = 3, 'the roll call lists who was present');
SELECT t.ok(t.rows('SELECT unpublish_minutes(''ee000000-0000-0000-0000-000000000001'')') = -1, 'a member cannot take minutes back to a draft');

SELECT t.minutes_audience('statuses', '{5a000000-0000-0000-0000-000000000001}');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_read')::boolean AND get_meeting_minutes(:e1) -> 'sections' IS NULL, 'minutes for chosen statuses are kept from the others');
SELECT t.minutes_audience('statuses', '{5a000000-0000-0000-0000-000000000002}');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'and shown to those statuses');
SELECT t.minutes_audience('present');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'minutes for those present: someone marked present reads them');
SELECT t.minutes_audience('group');
SELECT t.no_minutes_for('status');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'a status that may not see minutes sees none');
SELECT t.no_minutes_for('nothing');
SELECT t.no_minutes_for('role');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'nor does a role that may not');
SELECT t.no_minutes_for('nothing');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT unpublish_minutes(:e1);
SELECT t.ok(t.mm(:e1, 'status') = 'draft' AND t.mm(:e1, 'published_at') IS NULL, 'the Recorder takes them back to a draft');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_read')::boolean, 'and members no longer read them');
ROLLBACK;

BEGIN;  -- handing the minutes to someone for one meeting
SELECT t.setup_events();
SELECT t.recorder();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT set_minutes_taker('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003')$$) = -1, 'the Recorder cannot hand the minutes on');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(jsonb_array_length(get_meeting_minutes(:e1) -> 'members') = 3, 'the presiding officer gets the members to choose from');
SELECT t.ok(t.rows($$SELECT set_minutes_taker('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000009')$$) = -1, 'someone outside the group cannot be chosen');
SELECT set_minutes_taker(:e1, :p3);
SELECT t.ok(get_meeting_minutes(:e1) #>> '{note_taker,name}' = 'Chapter Alumnus' AND get_meeting_minutes(:e1) ->> 'called_to_order_at' IS NULL, 'the hand-over is recorded before the meeting starts');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_write')::boolean, 'the chosen member can write these minutes');
SELECT t.ok(NOT (get_meeting_minutes('ee000000-0000-0000-0000-000000000003') ->> 'can_write')::boolean, 'but not those of the next meeting');
SELECT start_meeting(:e1);
SELECT t.ok(t.mm(:e1, 'called_to_order_at') IS NOT NULL, 'and can start the meeting');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_minutes_taker(:e1, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_write')::boolean, 'taking it back ends that');
ROLLBACK;

BEGIN;  -- attendance rate: a meeting counts once it is adjourned
SELECT t.setup_rate();
SELECT t.mark_present(:e1, 'bb000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rate('bb000000-0000-0000-0000-000000000002') = '0/pending', 'a meeting still going on does not count');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT start_meeting(:e1);
SELECT t.backdate_start(:e1);
SELECT end_meeting(:e1);
SELECT t.ok(t.rate('bb000000-0000-0000-0000-000000000002') = '20/pending', 'it counts from its recorded adjournment');
ROLLBACK;

BEGIN;  -- arriving late and leaving
SELECT t.setup_rate();
SELECT t.recorder();
SELECT t.mark_present(:e1, 'bb000000-0000-0000-0000-000000000001');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT set_roll_call_taken(''ee000000-0000-0000-0000-000000000001'', true)') = -1, 'no roll call before the meeting starts');
SELECT start_meeting(:e1);
SELECT t.ok(t.rows($$SELECT set_attendance_time('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', 'left', true)$$) = -1, 'someone who is not present cannot be marked as having left');
SELECT set_event_attendance(:e1, '{bb000000-0000-0000-0000-000000000002}', 'present');
SELECT t.ok(jsonb_array_length(get_meeting_arrivals(:e1) -> 'late') = 0, 'before the roll call is taken nobody is late');
SELECT set_roll_call_taken(:e1, true);
SELECT t.ok(get_meeting_arrivals(:e1) ->> 'roll_call_at' IS NOT NULL AND (get_event_roster(:e1) ->> 'meeting_started')::boolean, 'the roll call is recorded as taken');
SELECT set_event_attendance(:e1, '{bb000000-0000-0000-0000-000000000003}', 'present');
SELECT t.ok(get_meeting_arrivals(:e1) #>> '{late,0,name}' = 'Chapter Alumnus' AND jsonb_array_length(get_meeting_arrivals(:e1) -> 'late') = 1, 'a member marked present after it arrived late');
SELECT set_attendance_time(:e1, 'bb000000-0000-0000-0000-000000000001', 'left', true);
SELECT t.ok(get_meeting_arrivals(:e1) #>> '{left,0,name}' = 'Chapter Officer', 'leaving is recorded with its time');
SELECT set_attendance_time(:e1, 'bb000000-0000-0000-0000-000000000001', 'left', false);
SELECT t.ok(jsonb_array_length(get_meeting_arrivals(:e1) -> 'left') = 0, 'and can be taken back');
SELECT set_attendance_time(:e1, :p3, 'late', false);
SELECT t.ok(jsonb_array_length(get_meeting_arrivals(:e1) -> 'late') = 0, 'a late mark can be taken off');
SELECT set_attendance_time(:e1, :p3, 'late', true);
SELECT set_event_attendance(:e1, '{bb000000-0000-0000-0000-000000000003}', 'absent');
SELECT set_roll_call_taken(:e1, false);
SELECT set_event_attendance(:e1, '{bb000000-0000-0000-0000-000000000003}', 'present');
SELECT t.ok(jsonb_array_length(get_meeting_arrivals(:e1) -> 'late') = 0, 'with the roll call reopened, marking present is not late');
SELECT set_attendance_time(:e1, :p3, 'late', true);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT set_attendance_time('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', 'late', false)$$) = -1, 'a member cannot change their own late mark');
SELECT t.ok(get_meeting_arrivals(:e1) IS NULL, 'or read the arrivals of a draft');
-- the setting
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.backdate_start(:e1);
SELECT end_meeting(:e1);
SELECT t.ok(t.rate(:p3) = '20/pending', 'late counts as present unless the chapter says otherwise');
SELECT t.late_setting(false);
SELECT t.ok(t.rate(:p3) = '0/pending', 'with the setting off, a late arrival counts as absent');
SELECT t.ok(t.rate('bb000000-0000-0000-0000-000000000002') = '20/pending', 'someone on time is not affected');
SELECT t.late_setting(true);
SELECT t.ok(t.rate(:p3) = '20/pending', 'and switching it back recounts');
SELECT publish_minutes(:e1);
SELECT t.ok(t.rows($$SELECT set_attendance_time('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', 'late', false)$$) = -1, 'the marks are fixed once the minutes are published');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_meeting_arrivals(:e1) #>> '{late,0,name}' = 'Chapter Alumnus', 'readers of published minutes see who arrived late');
ROLLBACK;
