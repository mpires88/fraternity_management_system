-- Phase 26.2: awards.
BEGIN;
INSERT INTO positions (id, group_id, title, slug) VALUES ('1a000000-0000-0000-0000-0000000000a1','6a000000-0000-0000-0000-000000000001','Chaplain','chaplain-aw');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES ('1a000000-0000-0000-0000-0000000000a1','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
INSERT INTO award_types (id, group_id, name, source) VALUES
  ('a7000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Brother of the Year','chapter'),
  ('a7000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000002','Director of the Year','chapter');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM award_types') = 1, 'a member sees their group''s award names only');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',''bb000000-0000-0000-0000-000000000002'',2026) RETURNING 1') = -1, 'a member cannot give an award');
SELECT t.ok(t.rows('INSERT INTO award_types (group_id, name) VALUES (''6a000000-0000-0000-0000-000000000001'',''Mine'') RETURNING 1') = -1, 'or add an award name');
SELECT t.ok(t.rows('UPDATE positions SET can_give_awards = true WHERE id = ''1a000000-0000-0000-0000-0000000000a1'' RETURNING 1') <= 0, 'or switch their own office on');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',''bb000000-0000-0000-0000-000000000002'',2026) RETURNING 1') = 1, 'an admin gives a member an award');
-- t.rows undoes what it ran, so the rows the next checks rely on are written for real
INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES ('6a000000-0000-0000-0000-000000000001','a7000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002',2026), ('6a000000-0000-0000-0000-000000000001','a7000000-0000-0000-0000-000000000001',NULL,2026);
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',''bb000000-0000-0000-0000-000000000002'',2026) RETURNING 1') = -1, 'not the same one twice in a year');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',NULL,2024) RETURNING 1') = 1, 'the group itself can receive one');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000002'',NULL,2026) RETURNING 1') = -1, 'an award name from another group is refused');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',''bb000000-0000-0000-0000-000000000009'',2026) RETURNING 1') = -1, 'so is a person outside the group');
SELECT t.ok(t.rows('UPDATE awards SET group_id = ''6a000000-0000-0000-0000-000000000002'' RETURNING 1') = -1, 'an award cannot be moved to another group');
SELECT t.ok(t.rows('UPDATE positions SET can_give_awards = true WHERE id = ''1a000000-0000-0000-0000-0000000000a1'' RETURNING 1') = 1, 'an admin lets an office give awards');
UPDATE positions SET can_give_awards = true WHERE id = '1a000000-0000-0000-0000-0000000000a1';

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM awards') = 2, 'a member reads the group''s awards');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000001'',''a7000000-0000-0000-0000-000000000001'',''bb000000-0000-0000-0000-000000000001'',2025) RETURNING 1') = 1, 'the holder of that office can now give one');
SELECT t.ok(t.rows('INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (''6a000000-0000-0000-0000-000000000002'',''a7000000-0000-0000-0000-000000000002'',NULL,2025) RETURNING 1') = -1, 'but not in another group');

SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows('SELECT 1 FROM awards') = 0, 'an outsider reads none');
SELECT t.ok(t.rows('DELETE FROM awards RETURNING 1') = 0, 'and removes none');
RESET ROLE;
ROLLBACK;
