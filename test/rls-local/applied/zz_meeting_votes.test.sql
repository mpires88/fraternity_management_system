-- Phase 21.4: motions and votes.
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''

CREATE OR REPLACE FUNCTION t.item(p_event uuid, p_title text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT i.id FROM meeting_items i JOIN meeting_sections s ON s.id = i.section_id
  WHERE s.event_id = p_event AND i.title = p_title
$$;
CREATE OR REPLACE FUNCTION t.motion(p_event uuid, p_title text, p_col text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT to_jsonb(m) ->> p_col FROM meeting_motions m WHERE m.item_id = t.item(p_event, p_title)
$$;
CREATE OR REPLACE FUNCTION t.poll(p_event uuid, p_title text, p_col text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT to_jsonb(p) ->> p_col FROM polls p JOIN meeting_motions m ON m.poll_id = p.id WHERE m.item_id = t.item(p_event, p_title)
$$;
CREATE OR REPLACE FUNCTION t.yes_option(p_event uuid, p_title text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT o.id FROM poll_options o JOIN meeting_motions m ON m.poll_id = o.poll_id WHERE m.item_id = t.item(p_event, p_title) AND o.sort_order = 0
$$;
-- A started meeting with an open motion and a closed one, three members present.
CREATE OR REPLACE FUNCTION t.voting_meeting() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.setup_events();
  PERFORM t.recorder();
  PERFORM t.closed_to_alumni();
  PERFORM t.login('aa000000-0000-0000-0000-000000000001');
  PERFORM save_meeting_agenda('ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'New business', '[{"title":"Buy a grill","kind":"motion"},{"title":"Parking","kind":"topic"}]'));
  PERFORM save_meeting_agenda('ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Old business', '[{"title":"Candidate vote","kind":"motion"}]', true));
  PERFORM t.mark_present('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001');
  PERFORM t.mark_present('ee000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002');
  PERFORM t.login('aa000000-0000-0000-0000-000000000002');
  PERFORM start_meeting('ee000000-0000-0000-0000-000000000001');
END $$;

BEGIN;  -- recording a motion by hand
-- motion_passes is internal (not callable with a member's key), so it is checked before signing in
SELECT t.ok(NOT motion_passes(5, 5, 'majority') AND motion_passes(6, 5, 'majority'), 'a majority is more for than against');
SELECT t.ok(motion_passes(10, 5, 'two_thirds') AND NOT motion_passes(9, 5, 'two_thirds') AND NOT motion_passes(0, 0, 'two_thirds'), 'two thirds is at least twice as many for as against');
SELECT t.voting_meeting();
SELECT t.ok(t.rows('SELECT 1 FROM meeting_motions') = -1, 'nobody reads the motions table directly');
SELECT save_motion(t.item(:e1, 'Buy a grill'), jsonb_build_object('wording', 'That the chapter buy a grill for $300', 'moved_by', :p1, 'seconded_by', :p2, 'how', 'counted', 'votes_for', 20, 'votes_against', 9, 'votes_abstain', 2));
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'result') = 'adopted' AND t.motion(:e1, 'Buy a grill', 'votes_abstain') = '2', 'a hand count is recorded and the result worked out');
SELECT save_motion(t.item(:e1, 'Buy a grill'), jsonb_build_object('how', 'counted', 'passing', 'two_thirds', 'votes_for', 20, 'votes_against', 11));
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'result') = 'failed', 'the same count fails a two-thirds motion');
SELECT save_motion(t.item(:e1, 'Buy a grill'), jsonb_build_object('how', 'voice', 'result', 'tabled'));
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'result') = 'tabled' AND t.motion(:e1, 'Buy a grill', 'votes_for') IS NULL, 'a voice vote has a result and no count');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), jsonb_build_object('moved_by', :p3))) = -1, 'the mover must be marked present');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), jsonb_build_object('moved_by', :p1, 'seconded_by', :p1))) = -1, 'nobody seconds their own motion');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), jsonb_build_object('how', 'counted', 'votes_for', 3))) = -1, 'a count needs for and against');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Parking'), '{}'::jsonb)) = -1, 'only a motion item takes a motion');
SELECT t.ok(get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'result'] = 'tabled' AND jsonb_array_length(get_meeting_motions(:e1) -> 'present') = 2, 'the note-taker reads the motions and who is present');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), '{}'::jsonb)) = -1, 'a member cannot record a motion');
SELECT t.ok(get_meeting_motions(:e1) -> 'motions' = '{}'::jsonb AND jsonb_array_length(get_meeting_motions(:e1) -> 'present') = 0, 'or read the motions of a draft');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_meeting_motions(:e1) IS NULL, 'an outsider gets nothing');
ROLLBACK;

BEGIN;  -- voting in the app
SELECT t.voting_meeting();
SELECT t.mark_present(:e1, :p3);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format('SELECT open_motion_vote(%L, false, %L)', t.item(:e1, 'Buy a grill'), 'majority')) = -1, 'a member cannot open a vote');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT save_motion(t.item(:e1, 'Buy a grill'), jsonb_build_object('wording', 'That the chapter buy a grill', 'moved_by', :p1));
SELECT open_motion_vote(t.item(:e1, 'Buy a grill'), false, 'majority');
SELECT t.ok(t.poll(:e1, 'Buy a grill', 'status') = 'open' AND t.poll(:e1, 'Buy a grill', 'lifecycle') = 'published' AND t.poll(:e1, 'Buy a grill', 'title') = 'That the chapter buy a grill', 'opening the vote makes an open poll with the wording');
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'moved_by') = :p1 AND t.motion(:e1, 'Buy a grill', 'how') = 'app', 'and keeps what was recorded');
SELECT t.ok(t.rows(format('SELECT open_motion_vote(%L, false, %L)', t.item(:e1, 'Buy a grill'), 'majority')) = -1, 'a motion is put to a vote once');
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), '{}'::jsonb)) = -1, 'the motion cannot be changed while voting is open');
SELECT t.ok(t.rows('SELECT end_meeting(''ee000000-0000-0000-0000-000000000001'')') = -1, 'the meeting cannot end with a vote open');
SELECT t.ok((get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'in_the_room'])::int = 3, 'the note-taker sees how many are in the room');
SELECT cast_motion_vote(t.item(:e1, 'Buy a grill'), 'yes');
SELECT t.ok(t.rows(format('SELECT cast_motion_vote(%L, %L)', t.item(:e1, 'Buy a grill'), 'no')) = -1, 'a member votes once');
SELECT t.ok(t.rows(format('SELECT cast_motion_vote(%L, %L)', t.item(:e1, 'Buy a grill'), 'maybe')) = -1, 'and only yes, no or abstain');

SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok((get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'vote_open'])::boolean AND (get_meeting_motions(:e1) ->> 'in_the_room')::boolean, 'a member in the room sees the open vote');
SELECT t.ok(get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'ballots'] IS NULL, 'but not how many have voted');
SELECT cast_motion_vote(t.item(:e1, 'Buy a grill'), 'no');
SELECT t.ok((get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'i_voted'])::boolean, 'and sees that they have voted');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_attendance_time(:e1, :p1, 'left', true);
SELECT t.ok(t.rows(format('SELECT cast_motion_vote(%L, %L)', t.item(:e1, 'Buy a grill'), 'yes')) = -1, 'someone who has left cannot vote');
SELECT t.ok(t.rows(format('INSERT INTO votes (poll_id, person_id, vote_data) VALUES (%L, %L, %L)', t.poll(:e1, 'Buy a grill', 'id'), :p1, jsonb_build_object('optionId', t.yes_option(:e1, 'Buy a grill')))) = -1, 'nor through the Polls page');
SELECT set_attendance_time(:e1, :p1, 'left', false);
INSERT INTO votes (poll_id, person_id, vote_data) VALUES (t.poll(:e1, 'Buy a grill', 'id')::uuid, :p1, jsonb_build_object('optionId', t.yes_option(:e1, 'Buy a grill')));
SELECT t.ok(true, 'a member in the room can also vote from the Polls page');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'ballots'])::int = 3, 'the note-taker sees how many have voted');
SELECT close_motion_vote(t.item(:e1, 'Buy a grill'));
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'votes_for') = '2' AND t.motion(:e1, 'Buy a grill', 'votes_against') = '1' AND t.motion(:e1, 'Buy a grill', 'result') = 'adopted', 'closing counts the vote and records the result');
SELECT t.ok(t.poll(:e1, 'Buy a grill', 'status') = 'closed', 'and closes the poll');
SELECT t.ok(t.rows(format('SELECT close_motion_vote(%L)', t.item(:e1, 'Buy a grill'))) = -1, 'a vote closes once');
SELECT save_motion(t.item(:e1, 'Buy a grill'), jsonb_build_object('wording', 'That the chapter buy a grill', 'moved_by', :p1, 'seconded_by', :p3, 'how', 'counted', 'votes_for', 99, 'votes_against', 0, 'result', 'adopted'));
SELECT t.ok(t.motion(:e1, 'Buy a grill', 'votes_for') = '2' AND t.motion(:e1, 'Buy a grill', 'seconded_by') = :p3, 'afterwards the seconder can be added but the count is the poll''s');

-- a closed section's vote
SELECT open_motion_vote(t.item(:e1, 'Candidate vote'), true, 'two_thirds');
SELECT t.ok(t.poll(:e1, 'Candidate vote', 'title') = 'Vote in closed session' AND t.poll(:e1, 'Candidate vote', 'vote_privacy') = 'private', 'a closed section''s poll does not carry the wording');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_meeting_motions(:e1) -> 'motions' -> t.item(:e1, 'Candidate vote')::text IS NULL, 'a member outside the closed audience does not see that vote');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT cast_motion_vote(t.item(:e1, 'Candidate vote'), 'abstain');
SELECT cancel_motion_vote(t.item(:e1, 'Candidate vote'));
SELECT t.ok(t.motion(:e1, 'Candidate vote', 'poll_id') IS NULL AND t.motion(:e1, 'Candidate vote', 'how') = 'voice', 'an open vote can be called off');
SELECT open_motion_vote(t.item(:e1, 'Candidate vote'), true, 'two_thirds');
SELECT cast_motion_vote(t.item(:e1, 'Candidate vote'), 'yes');
SELECT close_motion_vote(t.item(:e1, 'Candidate vote'));
SELECT t.ok(t.motion(:e1, 'Candidate vote', 'result') = 'adopted' AND t.poll(:e1, 'Candidate vote', 'lifecycle') = 'archived', 'a closed section''s poll leaves the Polls list when it closes');

-- published
SELECT t.backdate_start(:e1);
SELECT end_meeting(:e1);
SELECT publish_minutes(:e1);
SELECT t.ok(t.rows(format('SELECT save_motion(%L, %L)', t.item(:e1, 'Buy a grill'), '{}'::jsonb)) = -1, 'motions are fixed once the minutes are published');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'moved_by_name'] = 'Chapter Officer' AND get_meeting_motions(:e1) #>> ARRAY['motions', t.item(:e1, 'Buy a grill')::text, 'votes_for'] = '2', 'readers of the published minutes see the motion and its count');
SELECT t.ok(get_meeting_motions(:e1) -> 'motions' -> t.item(:e1, 'Candidate vote')::text IS NULL, 'but not a closed section''s motion');
ROLLBACK;

BEGIN;  -- a motion that leaves the agenda
SELECT t.voting_meeting();
SELECT open_motion_vote(t.item(:e1, 'Buy a grill'), false, 'majority');
SELECT save_meeting_agenda(:e1, t.agenda(:e1, 'New business', '[]'));
SELECT t.ok((SELECT count(*) FROM polls WHERE title = 'Buy a grill') = 0, 'removing the motion from the agenda takes its open vote with it');
ROLLBACK;
