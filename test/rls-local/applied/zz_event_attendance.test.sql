-- Phase 20.8a: event categories and attendance. Chapter 6a…01: admin =
-- person 1 (Commander 1a…01, made the presiding officer here), member =
-- person 2, person 3 holds Service Chair 1a…02 which runs Community
-- service. Events: e1 chapter meeting going on now, e2 service event going
-- on now, e3 chapter meeting tomorrow, e4 social (no attendance).
\set g '''6a000000-0000-0000-0000-000000000001'''
\set e1 '''ee000000-0000-0000-0000-000000000001'''
\set e2 '''ee000000-0000-0000-0000-000000000002'''
\set e3 '''ee000000-0000-0000-0000-000000000003'''
\set e4 '''ee000000-0000-0000-0000-000000000004'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
CREATE OR REPLACE FUNCTION t.cat(p_slug text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = p_slug
$$;
CREATE OR REPLACE FUNCTION t.cat2(p_slug text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-000000000002' AND slug = p_slug
$$;
CREATE OR REPLACE FUNCTION t.code(p_event uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT code FROM event_checkin_codes WHERE event_id = p_event
$$;
CREATE OR REPLACE FUNCTION t.att(p_event uuid, p_person uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT coalesce((SELECT status || '/' || method FROM event_attendance WHERE event_id = p_event AND person_id = p_person), 'none')
$$;
CREATE OR REPLACE FUNCTION t.setup_events() RETURNS void LANGUAGE sql AS $$
  UPDATE positions SET is_presiding_officer = true WHERE id = '1a000000-0000-0000-0000-000000000001';
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  UPDATE event_categories SET run_by_position_id = '1a000000-0000-0000-0000-000000000002', takes_attendance = true
    WHERE id = t.cat('community_service');
  INSERT INTO events (id, group_id, term_id, title, starts_at, ends_at, kind, category_id, created_by) VALUES
    ('ee000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Chapter meeting', now() - interval '10 minutes', now() + interval '1 hour', 'meeting', t.cat('chapter_meeting'), 'bb000000-0000-0000-0000-000000000001'),
    ('ee000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Food bank', now() - interval '10 minutes', NULL, 'service', t.cat('community_service'), 'bb000000-0000-0000-0000-000000000001'),
    ('ee000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Next meeting', now() + interval '1 day', now() + interval '25 hours', 'meeting', t.cat('chapter_meeting'), 'bb000000-0000-0000-0000-000000000001'),
    ('ee000000-0000-0000-0000-000000000004','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Formal', now() - interval '10 minutes', now() + interval '3 hours', 'social', t.cat('social'), 'bb000000-0000-0000-0000-000000000001');
$$;

BEGIN;  -- the preset list
SELECT t.ok((SELECT count(*) FROM groups g WHERE (SELECT count(*) FROM event_categories c WHERE c.group_id = g.id AND c.is_preset) <> 9) = 0, 'every group has the nine built-in categories');
SELECT t.ok((SELECT takes_attendance FROM event_categories WHERE id = t.cat('chapter_meeting')), 'attendance is taken at chapter meetings by default');
SELECT t.ok(NOT (SELECT takes_attendance FROM event_categories WHERE id = t.cat('social')), 'and not at socials');
INSERT INTO groups (id, organization_id, name, slug, group_type, is_primary)
SELECT '6a000000-0000-0000-0000-0000000000f2', organization_id, 'New Board', 'new-board-2', 'advisory_board', false
FROM groups WHERE id = '6a000000-0000-0000-0000-000000000002';
SELECT t.ok((SELECT count(*) FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-0000000000f2' AND is_preset) = 9, 'a new group gets them too');
SELECT make_event_category_presets('6a000000-0000-0000-0000-0000000000f2');
SELECT t.ok((SELECT count(*) FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-0000000000f2') = 9, 'making them twice adds nothing');
ROLLBACK;

BEGIN;  -- built-in categories stay
SELECT t.ok(t.rows($$DELETE FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'ritual'$$) = -1, 'a built-in category cannot be deleted');
ROLLBACK;

BEGIN;  -- who changes categories
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) = 9, 'a member sees the categories');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','Mine')$$) = -1, 'but cannot add one');
SELECT t.ok(t.rows($$UPDATE event_categories SET name = 'Mine' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' RETURNING 1$$) <= 0, 'or rename one');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','Theirs')$$) = -1, 'an admin of another group cannot add one here');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','Alumni weekend') RETURNING 1$$) = 1, 'an admin adds a category');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','  SOCIAL ')$$) = -1, 'not one with a name already in use');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name, slug, is_preset) VALUES ('6a000000-0000-0000-0000-000000000001','Fake','fake',true)$$) = -1, 'and not a built-in one');
SELECT t.ok(t.rows($$UPDATE event_categories SET name = 'Mixer' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' RETURNING 1$$) = 1, 'a built-in category can be renamed');
SELECT t.ok(t.rows($$UPDATE event_categories SET archived_at = now() WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' RETURNING 1$$) = -1, 'but not archived');
SELECT t.ok(t.rows($$UPDATE event_categories SET slug = NULL, is_preset = false WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' RETURNING 1$$) = -1, 'or turned into an ordinary one');
SELECT t.ok(t.rows($$UPDATE event_categories SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' RETURNING 1$$) = -1, 'or moved to another group');
SELECT t.ok(t.rows($$UPDATE event_categories SET run_by_position_id = (SELECT id FROM positions WHERE group_id = '6a000000-0000-0000-0000-000000000002' LIMIT 1) WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND slug = 'social' AND EXISTS (SELECT 1 FROM positions WHERE group_id = '6a000000-0000-0000-0000-000000000002') RETURNING 1$$) <= 0, 'a category cannot be run by another group''s position');
INSERT INTO event_categories (id, group_id, name) VALUES ('ec000000-0000-0000-0000-000000000001', :g, 'Retreat');
SELECT t.ok(t.rows($$UPDATE event_categories SET archived_at = now() WHERE id = 'ec000000-0000-0000-0000-000000000001' RETURNING 1$$) = 1, 'an added category can be archived');
UPDATE event_categories SET archived_at = now() WHERE id = 'ec000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$INSERT INTO events (group_id, title, starts_at, kind, category_id, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','X', now(), 'other', 'ec000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001')$$) = -1, 'no new events in an archived category');
SELECT t.ok(t.rows($$INSERT INTO event_categories (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','retreat')$$) = -1, 'an archived name is still taken');
ROLLBACK;

BEGIN;  -- who creates events
SELECT t.setup_events();
SELECT t.ok((SELECT takes_attendance FROM events WHERE id = :e1), 'an event takes attendance when its category does');
SELECT t.ok(NOT (SELECT takes_attendance FROM events WHERE id = :e4), 'and does not when its category does not');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO events (group_id, title, starts_at, kind, category_id, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','X', now(), 'other', t.cat('social'), 'bb000000-0000-0000-0000-000000000002')$$) = -1, 'a member cannot create an event');
SELECT t.ok(t.rows($$UPDATE events SET title = 'X' WHERE id = 'ee000000-0000-0000-0000-000000000002' RETURNING 1$$) = 0, 'or edit one');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$INSERT INTO events (group_id, title, starts_at, kind, category_id, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','Park clean-up', now(), 'service', t.cat('community_service'), 'bb000000-0000-0000-0000-000000000003') RETURNING 1$$) = 1, 'the officer who runs a category creates events in it');
SELECT t.ok(t.rows($$INSERT INTO events (group_id, title, starts_at, kind, category_id, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','Party', now(), 'social', t.cat('social'), 'bb000000-0000-0000-0000-000000000003')$$) = -1, 'but not in another category');
SELECT t.ok(t.rows($$UPDATE events SET title = 'Food bank shift' WHERE id = 'ee000000-0000-0000-0000-000000000002' RETURNING 1$$) = 1, 'they edit their own category''s events');
SELECT t.ok(t.rows($$UPDATE events SET category_id = t.cat('social') WHERE id = 'ee000000-0000-0000-0000-000000000002' RETURNING 1$$) = -1, 'but cannot move one to a category they do not run');
SELECT t.ok(t.rows($$UPDATE events SET title = 'X' WHERE id = 'ee000000-0000-0000-0000-000000000004' RETURNING 1$$) = 0, 'or edit another category''s event');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE events SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE id = 'ee000000-0000-0000-0000-000000000004' RETURNING 1$$) = -1, 'an event cannot be moved to another group');
SELECT t.ok(t.rows($$INSERT INTO events (group_id, title, starts_at, kind, category_id, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','X', now(), 'other', t.cat2('social'), 'bb000000-0000-0000-0000-000000000001')$$) = -1, 'or use another group''s category');
ROLLBACK;

BEGIN;  -- marking attendance
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000001', ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], 'present')$$) = -1, 'a member cannot mark attendance');
SELECT t.ok(get_event_roster(:e1) IS NULL, 'or see the roster');
SELECT t.ok(t.rows($$SELECT start_event_checkin('ee000000-0000-0000-0000-000000000001')$$) = -1, 'or open check-in');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000001', ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], 'present')$$) = -1, 'the service chair does not run the chapter meeting');
SELECT t.ok(set_event_attendance(:e2, ARRAY[:p2, :p3]::uuid[], 'present') = 2, 'they mark members present at their own event');
SELECT t.ok(t.att(:e2, :p2) = 'present/officer', 'it is recorded as marked by an officer');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000002', ARRAY['bb000000-0000-0000-0000-000000000009']::uuid[], 'present')$$) = -1, 'only members of the group can be marked');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000002', ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], 'excused')$$) = -1, 'an excused absence needs a reason');
SELECT t.ok(set_event_attendance(:e2, ARRAY[:p2]::uuid[], 'excused', 'Exam') = 1, 'with a reason it is recorded');
SELECT t.ok(t.att(:e2, :p2) = 'excused/officer', 'and replaces the earlier mark');
SELECT t.ok(set_event_attendance(:e2, ARRAY[:p2]::uuid[], 'absent') = 1, 'a mark can be cleared');
SELECT t.ok(t.att(:e2, :p2) = 'none', 'and then there is none');
SELECT t.ok(jsonb_array_length(get_event_roster(:e2) -> 'members') >= 3, 'the officer sees the whole roster');
SELECT t.ok(t.rows($$INSERT INTO event_attendance (event_id, person_id, status, method, marked_by) VALUES ('ee000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002','present','officer','bb000000-0000-0000-0000-000000000003')$$) = -1, 'attendance cannot be written directly');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000004', ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], 'present')$$) = -1, 'no attendance at an event that does not take it');
SELECT t.ok(set_event_attendance(:e1, ARRAY[:p2]::uuid[], 'excused', 'Family') = 1, 'the presiding officer excuses an absence from a chapter meeting');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM event_attendance$$) = 1, 'a member sees their own attendance only');
ROLLBACK;

BEGIN;  -- a chapter meeting run by another office: they mark, but do not excuse
SELECT t.setup_events();
UPDATE event_categories SET run_by_position_id = '1a000000-0000-0000-0000-000000000002' WHERE id = t.cat('chapter_meeting');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(set_event_attendance(:e1, ARRAY[:p2]::uuid[], 'present') = 1, 'the office that runs chapter meetings marks who came');
SELECT t.ok(t.rows($$SELECT set_event_attendance('ee000000-0000-0000-0000-000000000001', ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], 'excused', 'Exam')$$) = -1, 'but only the presiding officer excuses');
SELECT t.ok(NOT (get_event_roster(:e1) ->> 'can_excuse')::boolean, 'and the roster says so');
ROLLBACK;

BEGIN;  -- checking in with a code
SELECT t.setup_events();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT check_in_to_event('ee000000-0000-0000-0000-000000000001', 'ABCDEF')$$) = -1, 'no check-in before it is opened');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(length(start_event_checkin(:e1)) = 6, 'the officer opens check-in and gets a six-character code');
SELECT start_event_checkin(:e3);
SELECT t.ok(get_event_roster(:e1) ->> 'code' = t.code(:e1), 'the roster shows the code');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM event_checkin_codes$$) <= 0, 'a member cannot read the code');
SELECT t.ok(t.rows($$SELECT check_in_to_event('ee000000-0000-0000-0000-000000000001', 'ZZZZZZ')$$) = -1, 'a wrong code is refused');
SELECT t.ok(t.rows(format($$SELECT check_in_to_event('ee000000-0000-0000-0000-000000000003', %L)$$, t.code(:e3))) = -1, 'the right code does not work before the event');
SELECT check_in_to_event(:e1, ' ' || lower(t.code(:e1)) || ' ');
SELECT t.ok(t.att(:e1, :p2) = 'present/code', 'the right code checks the member in, however it is typed');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows(format($$SELECT check_in_to_event('ee000000-0000-0000-0000-000000000001', %L)$$, t.code(:e1))) = -1, 'someone outside the group cannot check in');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(set_event_attendance(:e1, ARRAY[:p2]::uuid[], 'absent') = 1, 'the officer can override a check-in');
SELECT stop_event_checkin(:e1);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT check_in_to_event('ee000000-0000-0000-0000-000000000001', 'ABCDEF')$$) = -1, 'once check-in is stopped the code is gone');
ROLLBACK;
