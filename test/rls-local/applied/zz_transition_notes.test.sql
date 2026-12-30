-- Phase 26.3: officer transition notes.
-- Fixture: bb…01 (admin) holds Commander (1a…01) for the active term 3a…01.
BEGIN;
INSERT INTO positions (id, group_id, title, slug) VALUES ('1a000000-0000-0000-0000-0000000000b1','6a000000-0000-0000-0000-000000000001','Recorder','recorder-tn');
INSERT INTO terms (id, group_id, definition_id, name, year, starts_on, ends_on, has_elections, has_budget, has_rollover, has_rush, officer_selection, status) VALUES
  ('3a000000-0000-0000-0000-0000000000b1','6a000000-0000-0000-0000-000000000001','2a000000-0000-0000-0000-000000000001','Spring 2026',2026,'2026-02-01','2026-05-31',false,false,false,false,'elected','completed');
-- the member holds Recorder now; the outsider-to-the-office (bb…04 is in group 2) does not
INSERT INTO position_assignments (id, position_id, person_id, group_id, term_id) VALUES
  ('9a000000-0000-0000-0000-0000000000b1','1a000000-0000-0000-0000-0000000000b1','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
INSERT INTO office_transition_notes (group_id, position_id, term_id, body) VALUES ('6a000000-0000-0000-0000-000000000002','1a000000-0000-0000-0000-0000000000b1','3a000000-0000-0000-0000-000000000001','Minutes go out by Friday.');
SELECT t.ok(t.rows('SELECT 1 FROM office_transition_notes WHERE group_id = ''6a000000-0000-0000-0000-000000000001'' AND updated_by = ''bb000000-0000-0000-0000-000000000002''') = 1, 'the holder writes a note; it is filed under the office''s own group and signed');
SELECT t.ok(t.rows('UPDATE office_transition_notes SET body = ''Changed'' RETURNING 1') = 1, 'and can change it');
SELECT t.ok(t.rows('INSERT INTO office_transition_notes (group_id, position_id, term_id, body) VALUES (''6a000000-0000-0000-0000-000000000001'',''1a000000-0000-0000-0000-0000000000b1'',''3a000000-0000-0000-0000-0000000000b1'',''x'') RETURNING 1') = -1, 'not for a term they did not hold it');
SELECT t.ok(t.rows('INSERT INTO office_transition_notes (group_id, position_id, term_id, body) VALUES (''6a000000-0000-0000-0000-000000000001'',''1a000000-0000-0000-0000-000000000001'',''3a000000-0000-0000-0000-000000000001'',''x'') RETURNING 1') = -1, 'not for an office they do not hold');
SELECT t.ok(t.rows('UPDATE office_transition_notes SET term_id = ''3a000000-0000-0000-0000-0000000000b1'' RETURNING 1') <= 0, 'a note cannot be moved to another term');
SELECT t.ok(t.rows('DELETE FROM office_transition_notes RETURNING 1') <= 0, 'or deleted');
SELECT t.ok((SELECT count(*) FROM get_my_transition_offices('6a000000-0000-0000-0000-000000000001') WHERE writable_term_id IS NOT NULL) = 1, 'their list shows the one office, open for writing');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('SELECT 1 FROM office_transition_notes') = 1, 'an admin reads it');
SELECT t.ok(t.rows('UPDATE office_transition_notes SET body = ''Admin edit'' RETURNING 1') = 0, 'but does not edit it');
SELECT t.ok((SELECT count(*) FROM get_my_transition_offices('6a000000-0000-0000-0000-000000000001')) = 2, 'an admin''s list has every office');
RESET ROLE;

-- The handover period ends: the note locks, and stays readable to its writer.
UPDATE position_assignments SET term_end = CURRENT_DATE - 1 WHERE id = '9a000000-0000-0000-0000-0000000000b1';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('UPDATE office_transition_notes SET body = ''Late'' RETURNING 1') = 0, 'after access ends the writer cannot change the note');
SELECT t.ok(t.rows('SELECT 1 FROM office_transition_notes') = 1, 'but still reads it, as a past holder');
RESET ROLE;

-- A member who never held the office, and an outsider.
DELETE FROM position_assignments WHERE id = '9a000000-0000-0000-0000-0000000000b1';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM office_transition_notes') = 0, 'a member who never held the office reads nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows('SELECT 1 FROM office_transition_notes') = 0, 'nor does an outsider');
RESET ROLE;
ROLLBACK;
