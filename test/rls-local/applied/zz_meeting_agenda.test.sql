-- Phase 21.2: the agenda. Chapter: admin and presiding officer = person 1
-- (aa…01), member = person 2 (aa…02), service chair = person 3 (aa…03),
-- outsider = aa…09. Events come from t.setup_events() (event attendance).
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e2 '''ee000000-0000-0000-0000-000000000002'''
CREATE OR REPLACE FUNCTION t.asec(p_event uuid, p_title text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM meeting_sections WHERE event_id = p_event AND title = p_title
$$;
CREATE OR REPLACE FUNCTION t.aseckind(p_event uuid, p_title text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT kind FROM meeting_sections WHERE event_id = p_event AND title = p_title
$$;
CREATE OR REPLACE FUNCTION t.asecs(p_event uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT string_agg(s.title || CASE WHEN s.is_closed THEN '*' ELSE '' END
    || coalesce('(' || (SELECT string_agg(i.title, '|' ORDER BY i.position) FROM meeting_items i WHERE i.section_id = s.id) || ')', ''),
    ',' ORDER BY s.position)
  FROM meeting_sections s WHERE s.event_id = p_event
$$;
-- The agenda as it stands, as save_meeting_agenda takes it, with the items given for one section.
CREATE OR REPLACE FUNCTION t.agenda(p_event uuid, p_section text DEFAULT NULL, p_items jsonb DEFAULT '[]', p_closed boolean DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$
  SELECT jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title,
    'is_closed', CASE WHEN s.title = p_section AND p_closed IS NOT NULL THEN p_closed ELSE s.is_closed END,
    'items', CASE WHEN s.title = p_section THEN p_items ELSE coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'note', i.note, 'kind', i.kind, 'poll_id', i.poll_id, 'proposal_id', i.proposal_id) ORDER BY i.position)
      FROM meeting_items i WHERE i.section_id = s.id), '[]'::jsonb) END
  ) ORDER BY s.position)
  FROM meeting_sections s WHERE s.event_id = p_event
$$;
CREATE OR REPLACE FUNCTION t.agenda_poll() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO polls (id, group_id, title, lifecycle, created_by) VALUES
    ('9a000000-0000-0000-0000-0000000000a1','6a000000-0000-0000-0000-000000000001','Spring formal venue','published','bb000000-0000-0000-0000-000000000001'),
    ('9a000000-0000-0000-0000-0000000000a9','6a000000-0000-0000-0000-000000000009','Their poll','published','bb000000-0000-0000-0000-000000000009');
$$;
CREATE OR REPLACE FUNCTION t.mark_present(p_event uuid, p_person uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO event_attendance (event_id, person_id, status, method, marked_by)
  VALUES (p_event, p_person, 'present', 'officer', 'bb000000-0000-0000-0000-000000000001')
$$;
CREATE OR REPLACE FUNCTION t.closed_to_alumni() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE event_categories SET closed_audience = 'statuses', closed_audience_status_ids = '{5a000000-0000-0000-0000-000000000001}'
  WHERE id = t.cat('chapter_meeting')
$$;

BEGIN;  -- a new meeting starts with its template
SELECT t.setup_events();
SELECT t.ok(t.asecs(:e1) = 'Roll call,Approval of the last minutes,Officer reports,Old business,New business,Announcements', 'a new chapter meeting gets the built-in sections');
SELECT t.ok(t.asecs(:e2) IS NULL, 'an event of a kind without minutes gets none');
SELECT t.ok(NOT make_meeting_sections(:e1), 'sections are not made twice');
ROLLBACK;

BEGIN;  -- the group's own template
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'Short', '[{"title":"Roll call","kind":"roll_call"},{"title":"Membership","kind":"general","is_closed":true}]');
UPDATE event_categories SET minutes_template_id = (SELECT id FROM meeting_templates WHERE name = 'Short') WHERE id = t.cat('chapter_meeting');
INSERT INTO events (id, group_id, title, starts_at, kind, category_id, created_by) VALUES ('ee000000-0000-0000-0000-0000000000a7','6a000000-0000-0000-0000-000000000001','Own', now() + interval '2 days', 'meeting', t.cat('chapter_meeting'), 'bb000000-0000-0000-0000-000000000001');
SELECT t.ok(t.asecs('ee000000-0000-0000-0000-0000000000a7') = 'Roll call,Membership*', 'a meeting starts from the template its kind names');
ROLLBACK;

BEGIN;  -- who writes the agenda
SELECT t.setup_events();
SELECT t.agenda_poll();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM meeting_sections') = -1, 'nobody reads the sections table directly');
SELECT t.ok(t.rows('SELECT 1 FROM meeting_items') = -1, 'or the items table');
SELECT t.ok((get_meeting_agenda(:e1) ->> 'exists')::boolean AND NOT (get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'a member reads the agenda but cannot edit it');
SELECT t.ok(jsonb_array_length(get_meeting_agenda(:e1) -> 'sections') = 6, 'with its six sections');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001'))) = -1, 'a member cannot save the agenda');
SELECT t.ok(get_agenda_vote_options(:e1) IS NULL, 'or see what can be put on it');
SELECT t.ok(t.rows('SELECT start_meeting_agenda(''ee000000-0000-0000-0000-000000000002'')') = -1, 'or start one');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_meeting_agenda(:e1) IS NULL, 'an outsider gets nothing');
SELECT t.ok(t.rows('SELECT * FROM get_agenda_event_ids(''6a000000-0000-0000-0000-000000000001'')') = 0, 'and no list of meetings');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'the presiding officer can edit');
SELECT save_meeting_agenda(:e1, t.agenda(:e1, 'New business', '[{"title":"Spring formal budget","note":"Treasurer presents","kind":"topic"},{"title":"Move to buy a new grill","kind":"motion"},{"title":"Venue","kind":"poll","poll_id":"9a000000-0000-0000-0000-0000000000a1"}]'));
SELECT t.ok(t.asecs(:e1) LIKE '%New business(Spring formal budget|Move to buy a new grill|Venue)%', 'items are saved in order');
SELECT t.ok(get_meeting_agenda(:e1) #>> '{sections,4,items,2,poll_state}' = 'published', 'a poll on the agenda shows its state');
SELECT t.ok(jsonb_array_length(get_agenda_vote_options(:e1) -> 'polls') = 1, 'only this group''s polls are offered');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Old business', '[{"title":"X","kind":"poll","poll_id":"9a000000-0000-0000-0000-0000000000a9"}]'))) = -1, 'another group''s poll cannot be put on the agenda');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Old business', '[{"title":"X","kind":"proposal","proposal_id":"9a000000-0000-0000-0000-0000000000a1"}]'))) = -1, 'nor a requirement change that does not exist');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Roll call', '[{"title":"X","kind":"topic"}]'))) = -1, 'roll call has no items');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Officer reports', '[]', true))) = -1, 'officer reports cannot be closed');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001', 'Roll call', '[]', true))) = -1, 'nor roll call');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000001') - 0)) = -1, 'roll call cannot be removed');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', (t.agenda('ee000000-0000-0000-0000-000000000001') - 0) || (t.agenda('ee000000-0000-0000-0000-000000000001') -> 0))) = -1, 'or moved from the top');
SELECT t.ok(t.rows(format('SELECT save_meeting_agenda(%L, %L)', 'ee000000-0000-0000-0000-000000000001', t.agenda('ee000000-0000-0000-0000-000000000003'))) = -1, 'sections of another meeting are refused');
SELECT t.ok(t.rows('SELECT save_meeting_agenda(''ee000000-0000-0000-0000-000000000001'', ''[]'')') = -1, 'an empty agenda is refused');
-- remove a section, add one, close one
SELECT save_meeting_agenda(:e1, (t.agenda(:e1, 'New business', '[{"title":"Only this","kind":"topic"}]') - 5) || '[{"title":"Membership","is_closed":true,"items":[{"title":"Candidate review","kind":"topic"}]}]'::jsonb);
SELECT t.ok(t.asecs(:e1) = 'Roll call,Approval of the last minutes,Officer reports,Old business,New business(Only this),Membership*(Candidate review)', 'sections are added and removed, items left out are removed');
SELECT t.ok(t.aseckind(:e1, 'Membership') = 'general', 'a new section is a general one');

-- the service chair runs community service, not chapter meetings
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT (get_meeting_agenda(:e1) ->> 'can_edit')::boolean, 'an officer who runs another category cannot edit this agenda');
SELECT t.ok(get_meeting_agenda(:e2) ->> 'exists' = 'false' AND get_meeting_agenda(:e2) ->> 'keeps_minutes' = 'false', 'an event without an agenda says so');
SELECT t.ok(t.rows('SELECT start_meeting_agenda(''ee000000-0000-0000-0000-000000000002'')') = -1, 'no agenda where minutes are not kept');
ROLLBACK;

BEGIN;  -- closed sections
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_meeting_agenda(:e1, t.agenda(:e1, 'New business', '[{"title":"Candidate review","kind":"topic"}]', true));
SELECT t.ok(get_meeting_agenda(:e1) #>> '{sections,4,items,0,title}' = 'Candidate review', 'the writer sees a closed section''s items');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(get_meeting_agenda(:e1) #>> '{sections,4,title}' = 'New business' AND (get_meeting_agenda(:e1) #>> '{sections,4,items_hidden}')::boolean, 'a member not yet present sees that the section is closed');
SELECT t.ok(jsonb_array_length(get_meeting_agenda(:e1) #> '{sections,4,items}') = 0, 'but not what is in it');
SELECT t.mark_present(:e1, 'bb000000-0000-0000-0000-000000000002');
SELECT t.ok(jsonb_array_length(get_meeting_agenda(:e1) #> '{sections,4,items}') = 1, 'once marked present, the member reads it');
SELECT t.closed_to_alumni();
SELECT t.ok(jsonb_array_length(get_meeting_agenda(:e1) #> '{sections,4,items}') = (SELECT count(*)::int FROM group_memberships WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001' AND status_id = '5a000000-0000-0000-0000-000000000001' AND ended_at IS NULL), 'with closed sections for chosen statuses, only those statuses read them');
ROLLBACK;

BEGIN;  -- starting an agenda later, and the calendar list
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE event_categories SET keeps_minutes = true WHERE id = t.cat('community_service');
SELECT start_meeting_agenda(:e2);
SELECT t.ok(t.asecs(:e2) LIKE 'Roll call,%', 'an agenda is started for a meeting made before its kind kept minutes');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT * FROM get_agenda_event_ids(''6a000000-0000-0000-0000-000000000001'')') = 3, 'a member gets the meetings that have an agenda');
ROLLBACK;
