-- Closed sections and admins (20261221000029). Owner's rule: a chapter admin
-- cannot read the closed section if they weren't in the room.
-- Here person 1 (aa…01) is an admin only: the presiding flag is taken off
-- their office. Recorder = person 2, who takes the minutes by office.
-- Person 3 is an ordinary member. Closed sections go to those present
-- (20261221000030: with no exception for the people who take the minutes).
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
CREATE OR REPLACE FUNCTION t.sec(p_event uuid, p_title text, p_col text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT to_jsonb(s) ->> p_col FROM meeting_sections s WHERE s.event_id = p_event AND s.title = p_title
$$;
CREATE OR REPLACE FUNCTION t.sec_items(p_event uuid, p_title text) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$
  SELECT count(*)::int FROM meeting_items i JOIN meeting_sections s ON s.id = i.section_id
  WHERE s.event_id = p_event AND s.title = p_title
$$;
CREATE OR REPLACE FUNCTION t.motion_payload() RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('wording', 'That the candidate be admitted',
    'moved_by', 'bb000000-0000-0000-0000-000000000002', 'seconded_by', 'bb000000-0000-0000-0000-000000000003',
    'how', 'counted', 'votes_for', 2, 'votes_against', 0, 'votes_abstain', 0)
$$;
-- A started meeting with a closed section (a topic and a motion), minutes
-- written by the Recorder; the admin is not marked present.
CREATE OR REPLACE FUNCTION t.closed_meeting() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.setup_events();
  PERFORM t.recorder();
  UPDATE positions SET is_presiding_officer = false WHERE id = '1a000000-0000-0000-0000-000000000001';
  PERFORM t.login('aa000000-0000-0000-0000-000000000001');
  PERFORM save_meeting_agenda('ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'New business', '[{"title":"Candidate review","kind":"topic"},{"title":"Candidate vote","kind":"motion"}]', true));
END $$;

BEGIN;  -- before the meeting the admin builds the closed part of the agenda
SELECT t.closed_meeting();
SELECT t.ok(jsonb_array_length(get_meeting_agenda(:e1) #> '{sections,4,items}') = 2, 'before the call to order an admin reads the closed items they wrote');

SELECT t.mark_present(:e1, :p2);
SELECT t.mark_present(:e1, :p3);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT start_meeting(:e1);
SELECT save_minutes(:e1, t.notes(:e1, 'Notes on'));

-- the admin who is not in the room
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((get_meeting_minutes(:e1) ->> 'can_write')::boolean, 'an absent admin can still write the minutes');
SELECT t.ok((get_meeting_minutes(:e1) #>> '{sections,4,hidden}')::boolean AND get_meeting_minutes(:e1) #>> '{sections,4,notes}' IS NULL AND jsonb_array_length(get_meeting_minutes(:e1) #> '{sections,4,items}') = 0, 'but does not read the closed section');
SELECT t.ok((get_meeting_agenda(:e1) #>> '{sections,4,items_hidden}')::boolean AND jsonb_array_length(get_meeting_agenda(:e1) #> '{sections,4,items}') = 0, 'nor its agenda items');
SELECT t.ok(get_meeting_motions(:e1) -> 'motions' -> (t.item(:e1, 'Candidate vote'))::text IS NULL, 'nor its motion');

SELECT save_minutes(:e1, t.notes(:e1, 'Wiped'));
SELECT t.ok(t.sec(:e1, 'Old business', 'notes') = 'Wiped Old business', 'what they save reaches the open sections');
SELECT t.ok(t.sec(:e1, 'New business', 'notes') = 'Notes on New business' AND t.sec(:e1, 'New business', 'released_note') = 'Released New business', 'and leaves the closed section as it was');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Candidate vote'), t.motion_payload())) = -1, 'they cannot record the closed motion');
SELECT t.ok(t.rows(format('SELECT open_motion_vote(%L, false, %L)', t.item(:e1, 'Candidate vote'), 'majority')) = -1, 'or open a vote on it');

SELECT save_meeting_agenda(:e1, t.agenda(:e1, 'New business', '[]', false));
SELECT t.ok(t.sec(:e1, 'New business', 'is_closed') = 'true' AND t.sec_items(:e1, 'New business') = 2, 'they cannot open the closed section or empty it');
SELECT save_meeting_agenda(:e1, (SELECT jsonb_agg(x) FROM jsonb_array_elements(t.agenda(:e1)) x WHERE x ->> 'title' <> 'New business'));
SELECT t.ok(t.sec(:e1, 'New business', 'is_closed') = 'true' AND t.sec_items(:e1, 'New business') = 2, 'or remove it');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Old business', jsonb_build_array(jsonb_build_object('id', t.item('ee000000-0000-0000-0000-000000000001', 'Candidate review'), 'title', 'Moved out', 'kind', 'topic'))))) = -1, 'or move one of its items into an open section');
SELECT t.ok(t.rows(format('SELECT set_minutes_taker(%L, %L)', 'ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001')) = -1, 'or hand the minutes to themselves');

-- once they are in the room
SELECT t.mark_present(:e1, :p1);
SELECT t.ok((SELECT x ->> 'notes' FROM jsonb_array_elements(get_meeting_minutes(:e1) -> 'sections') x WHERE x ->> 'title' = 'New business') = 'Notes on New business', 'an admin marked present reads the closed section');
SELECT t.ok(t.rows(format('SELECT set_minutes_taker(%L, %L)', 'ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003')) = 1, 'and can hand the minutes on');
ROLLBACK;

BEGIN;  -- the people whose job the minutes are
SELECT t.closed_meeting();
SELECT t.mark_present(:e1, :p3);
SELECT set_minutes_taker(:e1, :p2);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT start_meeting(:e1);
SELECT t.ok((get_meeting_minutes(:e1) #>> '{sections,4,hidden}')::boolean AND jsonb_array_length(get_meeting_minutes(:e1) #> '{sections,4,items}') = 0, 'whoever takes the minutes does not read the closed section until marked present');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Candidate vote'), t.motion_payload())) = -1, 'nor record its motion');
SELECT t.mark_present(:e1, :p2);
SELECT t.ok(jsonb_array_length(get_meeting_minutes(:e1) #> '{sections,4,items}') = 2, 'and reads it once marked present');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Candidate vote'), t.motion_payload())) = 1, 'and records its motion');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT (get_meeting_minutes(:e1) ->> 'can_write')::boolean AND get_meeting_minutes(:e1) #>> '{note_taker,name}' IS NOT NULL AND get_meeting_minutes(:e1) -> 'sections' IS NULL, 'a member is told who was handed the minutes, and nothing of the draft');
SELECT t.ok(get_meeting_agenda(:e1) #>> '{sections,4,items,0,title}' = 'Candidate review', 'a member who is present reads it');
ROLLBACK;
