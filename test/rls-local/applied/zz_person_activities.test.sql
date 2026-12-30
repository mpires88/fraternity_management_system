-- Phase 26.1: campus involvement.
BEGIN;
INSERT INTO person_activities (id, person_id, organization, role, started_on, ended_on) VALUES
  ('ca000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', 'Chess Club', NULL, '2024-09-01', '2026-05-01'),
  ('ca000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000001', 'Class Council', 'Secretary', '2025-09-01', NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM person_activities') = 2, 'a member sees their own and a chapter brother''s');
SELECT t.ok(t.rows('INSERT INTO person_activities (person_id, organization, role, started_on) VALUES (''bb000000-0000-0000-0000-000000000002'', ''Debate Team'', ''President'', ''2025-01-01'') RETURNING 1') = 1, 'a member adds their own');
SELECT t.ok(t.rows('UPDATE person_activities SET ended_on = ''2026-06-01'' WHERE id = ''ca000000-0000-0000-0000-000000000001'' RETURNING 1') = 1, 'and changes it');
SELECT t.ok(t.rows('INSERT INTO person_activities (person_id, organization, started_on) VALUES (''bb000000-0000-0000-0000-000000000001'', ''Fake Club'', ''2025-01-01'') RETURNING 1') = -1, 'but cannot add one for someone else');
SELECT t.ok(t.rows('UPDATE person_activities SET organization = ''x'' WHERE id = ''ca000000-0000-0000-0000-000000000002'' RETURNING 1') = 0, 'or change someone else''s');
SELECT t.ok(t.rows('DELETE FROM person_activities WHERE id = ''ca000000-0000-0000-0000-000000000002'' RETURNING 1') = 0, 'or remove it');
SELECT t.ok(t.rows('UPDATE person_activities SET ended_on = ''2020-01-01'' WHERE id = ''ca000000-0000-0000-0000-000000000001'' RETURNING 1') = -1, 'an end before the start is refused');
SELECT t.ok(t.rows('INSERT INTO person_activities (person_id, organization, started_on) VALUES (''bb000000-0000-0000-0000-000000000002'', ''  '', ''2025-01-01'') RETURNING 1') = -1, 'so is a blank organization');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('UPDATE person_activities SET role = ''Treasurer'' WHERE id = ''ca000000-0000-0000-0000-000000000001'' RETURNING 1') = 1, 'a chapter admin can correct a member''s entry');
SELECT t.ok(t.rows('UPDATE person_activities SET person_id = ''bb000000-0000-0000-0000-000000000001'' WHERE id = ''ca000000-0000-0000-0000-000000000001'' RETURNING 1') = -1, 'but not move it to another person');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows('SELECT 1 FROM person_activities') = 0, 'an outsider sees none');
SELECT t.ok(t.rows('DELETE FROM person_activities RETURNING 1') = 0, 'and removes none');
RESET ROLE;
ROLLBACK;
