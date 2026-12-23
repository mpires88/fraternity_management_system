-- Phase 21.1: meeting settings and templates. Chapter: admin = person 1
-- (login aa…01), member = person 2 (aa…02), outsider = aa…09.
\set g1 '''6a000000-0000-0000-0000-000000000001'''
\set g9 '''6a000000-0000-0000-0000-000000000009'''
\set builtin '''00000000-0000-0000-0000-0000000000a1'''
\set secs '''[{"title":"Roll call","kind":"roll_call"},{"title":"Finances","kind":"general"},{"title":"Membership","kind":"general","is_closed":true}]'''
CREATE OR REPLACE FUNCTION t.mcat(p_slug text, p_group uuid DEFAULT '6a000000-0000-0000-0000-000000000001') RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM event_categories WHERE slug = p_slug AND group_id = p_group
$$;
CREATE OR REPLACE FUNCTION t.catval(p_slug text, p_col text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v text; BEGIN
  EXECUTE format('SELECT %I::text FROM event_categories WHERE slug = $1 AND group_id = ''6a000000-0000-0000-0000-000000000001''', p_col) INTO v USING p_slug;
  RETURN v;
END $$;
CREATE OR REPLACE FUNCTION t.tpl(p_name text) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM meeting_templates WHERE name = p_name AND group_id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.tplsecs(p_name text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT string_agg(s.title || CASE WHEN s.is_closed THEN '*' ELSE '' END, ',' ORDER BY s.position)
  FROM meeting_template_sections s WHERE s.template_id = t.tpl(p_name)
$$;
CREATE OR REPLACE FUNCTION t.publish_days(v jsonb) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}',
    coalesce(settings -> 'general', '{}'::jsonb) || jsonb_build_object('minutes_publish_days', v))
  WHERE id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.other_sub() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type) VALUES
    ('cc000000-0000-0000-0000-0000000000f1','6a000000-0000-0000-0000-000000000001','Board','board-x','committee'),
    ('cc000000-0000-0000-0000-0000000000f9','6a000000-0000-0000-0000-000000000009','Theirs','theirs','committee');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-0000000000f9','6a000000-0000-0000-0000-000000000009','Their office','their-office');
$$;

BEGIN;  -- what exists from the start
SELECT t.ok(t.catval('chapter_meeting','keeps_minutes') = 'true', 'chapter meetings keep minutes from the start');
SELECT t.ok(t.catval('exec_board_meeting','keeps_minutes') = 'true', 'so do executive board meetings');
SELECT t.ok(t.catval('social','keeps_minutes') = 'false', 'a social does not');
SELECT t.ok(t.catval('chapter_meeting','minutes_audience') = 'group', 'chapter minutes start readable by the group');
SELECT t.ok(t.catval('exec_board_meeting','minutes_audience') = 'present', 'board minutes start readable by those present');
SELECT t.ok(minutes_publish_days(:g1) = 3, 'the deadline is 3 days unless set');
SELECT t.publish_days('7');
SELECT t.ok(minutes_publish_days(:g1) = 7, 'a saved deadline is read');
SELECT t.publish_days('0');
SELECT t.ok(minutes_publish_days(:g1) = 0, '0 means no deadline');
SELECT t.publish_days('99');
SELECT t.ok(minutes_publish_days(:g1) = 3, 'a value out of range falls back to 3');
SELECT t.publish_days('"x"');
SELECT t.ok(minutes_publish_days(:g1) = 3, 'so does a value that is not a number');
ROLLBACK;

BEGIN;  -- reading templates
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM meeting_templates WHERE group_id IS NULL') = 1, 'a member reads the built-in template');
SELECT t.ok(t.rows($$SELECT 1 FROM meeting_template_sections WHERE template_id = '00000000-0000-0000-0000-0000000000a1'$$) = 6, 'and its six sections');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'Mine', '[{"title":"A"}]')$$) = -1, 'a member cannot make a template');
SELECT t.ok(t.rows($$INSERT INTO meeting_templates (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','Direct')$$) = -1, 'nor write one directly');
ROLLBACK;

BEGIN;  -- an admin makes and changes templates
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(save_meeting_template(:g1, NULL, '  Board meeting ', :secs::jsonb) IS NOT NULL, 'an admin makes a template');
SELECT t.ok(t.tplsecs('Board meeting') = 'Roll call,Finances,Membership*', 'its sections are kept in order, the closed one marked');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'board MEETING', '[{"title":"A"}]')$$) = -1, 'two templates cannot share a name');
SELECT t.ok(save_meeting_template(:g1, t.tpl('Board meeting'), 'Board meeting', '[{"title":"Decisions"},{"title":"Other"}]'::jsonb) = t.tpl('Board meeting'), 'saving again replaces it');
SELECT t.ok(t.tplsecs('Board meeting') = 'Decisions,Other', 'with the new sections');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[]')$$) = -1, 'a template needs a section');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"  "}]')$$) = -1, 'a section needs a title');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"Roll","kind":"roll_call","is_closed":true}]')$$) = -1, 'roll call cannot be closed');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"Last minutes","kind":"approval","is_closed":true}]')$$) = -1, 'approval of the last minutes cannot be closed');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"Reports","kind":"reports","is_closed":true}]')$$) = -1, 'reports cannot be closed');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"A"},{"title":"Roll","kind":"roll_call"}]')$$) = -1, 'roll call comes first');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"A","kind":"approval"},{"title":"B","kind":"approval"}]')$$) = -1, 'one approval at most');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', NULL, 'X', '[{"title":"A","kind":"speech"}]')$$) = -1, 'an unknown kind is refused');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000009', NULL, 'X', '[{"title":"A"}]')$$) = -1, 'an admin cannot make one for another group');
SELECT t.ok(t.rows($$SELECT save_meeting_template('6a000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Hijack', '[{"title":"A"}]')$$) = -1, 'the built-in template cannot be changed');
SELECT t.ok(t.rows($$SELECT archive_meeting_template('00000000-0000-0000-0000-0000000000a1', true)$$) = -1, 'nor archived');
SELECT t.ok(t.rows($$DELETE FROM meeting_template_sections WHERE template_id = '00000000-0000-0000-0000-0000000000a1' RETURNING 1$$) <= 0, 'nor its sections removed directly');
-- a kind of meeting starts from it
UPDATE event_categories SET minutes_template_id = t.tpl('Board meeting') WHERE id = t.mcat('exec_board_meeting');
SELECT t.ok(t.catval('exec_board_meeting','minutes_template_id') = t.tpl('Board meeting')::text, 'a kind of meeting can start from the group''s template');
SELECT t.ok(t.rows(format('SELECT archive_meeting_template(%L, true)', t.tpl('Board meeting'))) = -1, 'a template in use cannot be archived');
UPDATE event_categories SET minutes_template_id = NULL WHERE id = t.mcat('exec_board_meeting');
SELECT archive_meeting_template(t.tpl('Board meeting'), true);
SELECT t.ok(t.rows($$SELECT 1 FROM meeting_templates WHERE name = 'Board meeting' AND archived_at IS NOT NULL$$) = 1, 'once free it is archived');
SELECT t.ok(t.rows(format('UPDATE event_categories SET minutes_template_id = %L WHERE slug = ''exec_board_meeting'' AND group_id = %L', t.tpl('Board meeting'), '6a000000-0000-0000-0000-000000000001')) = -1, 'an archived template cannot be chosen');
SELECT t.ok(t.rows(format('SELECT save_meeting_template(%L, %L, ''Board meeting'', ''[{"title":"A"}]'')', '6a000000-0000-0000-0000-000000000001', t.tpl('Board meeting'))) = -1, 'nor edited');
SELECT archive_meeting_template(t.tpl('Board meeting'), false);
SELECT t.ok(t.rows($$SELECT 1 FROM meeting_templates WHERE name = 'Board meeting' AND archived_at IS NULL$$) = 1, 'and it can be brought back');
ROLLBACK;

BEGIN;  -- minutes settings on a kind of meeting
SELECT t.other_sub();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE event_categories SET minutes_position_id = '1a000000-0000-0000-0000-000000000001',
  minutes_audience = 'statuses', minutes_audience_status_ids = ARRAY['5a000000-0000-0000-0000-000000000001']::uuid[],
  closed_audience = 'subgroup', closed_audience_subgroup_id = 'cc000000-0000-0000-0000-0000000000f1'
WHERE id = t.mcat('chapter_meeting');
SELECT t.ok(t.catval('chapter_meeting','minutes_audience') = 'statuses' AND t.catval('chapter_meeting','closed_audience') = 'subgroup', 'an admin sets who reads the minutes and the closed sections');
SELECT t.ok(t.catval('chapter_meeting','minutes_position_id') = '1a000000-0000-0000-0000-000000000001', 'and who takes them');
UPDATE event_categories SET minutes_audience = 'group' WHERE id = t.mcat('chapter_meeting');
SELECT t.ok(t.catval('chapter_meeting','minutes_audience_status_ids') = '{}', 'statuses no longer used are cleared');
SELECT t.ok(t.rows($$UPDATE event_categories SET minutes_audience = 'statuses' WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'choosing statuses needs at least one');
SELECT t.ok(t.rows($$UPDATE event_categories SET minutes_audience = 'statuses', minutes_audience_status_ids = ARRAY[gen_random_uuid()] WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'and a real status');
SELECT t.ok(t.rows($$UPDATE event_categories SET minutes_audience = 'subgroup', minutes_audience_subgroup_id = 'cc000000-0000-0000-0000-0000000000f9' WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'another group''s subgroup is refused');
SELECT t.ok(t.rows($$UPDATE event_categories SET closed_audience = 'subgroup', closed_audience_subgroup_id = NULL WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'a closed audience of a subgroup needs one');
SELECT t.ok(t.rows($$UPDATE event_categories SET closed_audience = 'group' WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'closed sections are never open to the whole group');
SELECT t.ok(t.rows($$UPDATE event_categories SET minutes_position_id = '1a000000-0000-0000-0000-0000000000f9' WHERE slug = 'chapter_meeting' AND group_id = '6a000000-0000-0000-0000-000000000001'$$) = -1, 'another group''s office cannot take the minutes');
UPDATE event_categories SET keeps_minutes = true WHERE id = t.mcat('social');
SELECT t.ok(t.catval('social','keeps_minutes') = 'false', 'minutes need attendance: without it they stay off');
UPDATE event_categories SET takes_attendance = true, keeps_minutes = true WHERE id = t.mcat('social');
SELECT t.ok(t.catval('social','keeps_minutes') = 'true', 'with attendance they can be turned on');
UPDATE event_categories SET takes_attendance = false WHERE id = t.mcat('social');
SELECT t.ok(t.catval('social','keeps_minutes') = 'false', 'turning attendance off turns minutes off');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
UPDATE event_categories SET minutes_audience = 'present' WHERE id = t.mcat('chapter_meeting');
SELECT t.ok(t.catval('chapter_meeting','minutes_audience') = 'group', 'a member cannot change who reads the minutes');
ROLLBACK;

BEGIN;  -- outsiders and new groups
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM meeting_templates WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) = 0, 'an outsider sees none of the group''s templates');
ROLLBACK;
BEGIN;
INSERT INTO meeting_templates (group_id, name) VALUES (:g1, 'Hidden');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM meeting_templates WHERE name = 'Hidden'$$) = 0, 'even when one exists');
ROLLBACK;
BEGIN;
INSERT INTO groups (id, organization_id, name, slug, group_type, is_primary) VALUES
  ('6a000000-0000-0000-0000-0000000000aa','0a000000-0000-0000-0000-000000000002','New Board','new-board','advisory_board',false);
SELECT t.ok((SELECT keeps_minutes AND minutes_audience = 'group' FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-0000000000aa' AND slug = 'chapter_meeting'), 'a new group''s chapter meeting keeps minutes');
SELECT t.ok((SELECT keeps_minutes AND minutes_audience = 'present' FROM event_categories WHERE group_id = '6a000000-0000-0000-0000-0000000000aa' AND slug = 'exec_board_meeting'), 'and its board meeting, readable by those present');
ROLLBACK;
