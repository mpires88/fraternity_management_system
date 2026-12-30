-- 20261228000005_chore_schedule.sql: repeating chores and the rotation.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''

BEGIN;
-- This file is about schedules. The manager puts themselves on lists here, which
-- 20261230000001 refuses (tested in zz_chores_zown), so that rule stands aside.
ALTER TABLE chores DISABLE TRIGGER chore_rotation_own_rules;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', false, 60, 'off', ARRAY[2, 5]::smallint[]);
SELECT save_chore(:chapter, NULL, 'Kitchen', '{}', false, true, 1000, 0, 10, 0, true) AS kitchen \gset
SELECT save_chore(:chapter, NULL, 'Trash', '{}', false, false, 1000, 0, 10, 0, true) AS trash \gset
SELECT save_chore(:chapter, NULL, 'Halls', '{}', false, true, 1000, 0, 10, 0, true) AS halls \gset

-- ── who can set a schedule ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format($$SELECT save_chore_schedule(%L, ARRAY[0,1,2,3,4,5,6]::smallint[], false, '21:00', NULL, NULL, 1, true, ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[])$$, :'kitchen')) < 0, 'a member cannot set a schedule');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT save_chore_schedule(%L, ARRAY[1]::smallint[], false, '21:00', NULL, NULL, 1, true, ARRAY['bb000000-0000-0000-0000-000000000009']::uuid[])$$, :'kitchen')) < 0, 'someone outside the group cannot be put on a chore''s list');
SELECT t.ok(t.rows(format($$SELECT save_chore_schedule(%L, ARRAY[1]::smallint[], false, '21:00', NULL, NULL, 1, true, '{}')$$, :'kitchen')) < 0, 'a schedule needs people');

-- ── every day, one person, three on the list ──
SELECT save_chore_schedule(:'kitchen', ARRAY[0,1,2,3,4,5,6]::smallint[], false, '23:59', NULL, NULL, 1, true, ARRAY[:p1, :p2, :p3]::uuid[]);
SELECT t.ok((SELECT count(*) BETWEEN 14 AND 15 FROM chore_turns WHERE chore_id = :'kitchen'), 'turns are filled in two weeks ahead');
SELECT t.ok((SELECT count(DISTINCT planned_for) = count(*) FROM chore_turns WHERE chore_id = :'kitchen'), 'one person each day');
SELECT t.ok((SELECT bool_and(person_id = (ARRAY[:p1, :p2, :p3]::uuid[])[1 + ((rn - 1) % 3)]) FROM (SELECT person_id, row_number() OVER (ORDER BY planned_for) AS rn FROM chore_turns WHERE chore_id = :'kitchen') x), 'the list is followed in order, so nobody repeats before everyone has had it');
SELECT t.ok((SELECT bool_and((due_at AT TIME ZONE 'America/New_York')::time = '23:59' AND (due_at AT TIME ZONE 'America/New_York')::date = planned_for AND closes_at = due_at + interval '7 days' AND opens_at IS NULL AND penalty_cents = 1000 AND needs_check) FROM chore_turns WHERE chore_id = :'kitchen'), 'each is due at the set chapter time, with the chore''s rules');
SELECT fill_chore_turns(:chapter);
SELECT t.ok((SELECT count(DISTINCT planned_for) = count(*) FROM chore_turns WHERE chore_id = :'kitchen'), 'filling in again adds nothing twice');

-- ── a member opening the page keeps it going ──
RESET ROLE;
UPDATE chores SET planned_through = planned_through - 3 WHERE id = :'kitchen';
DELETE FROM chore_turns WHERE chore_id = :'kitchen' AND planned_for > (SELECT planned_through FROM chores WHERE id = :'kitchen');
UPDATE chores SET rotation_next = rotation_next - 3 WHERE id = :'kitchen';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(fill_chore_turns(:chapter) = 3, 'any member looking tops the schedule up');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(fill_chore_turns(:chapter) = 0, 'someone in another group does not');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) BETWEEN 4 AND 5 FROM chore_turns WHERE chore_id = :'kitchen'), 'a member still sees only their own turns');

-- ── two people each time ──
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_schedule(:'halls', ARRAY[0,1,2,3,4,5,6]::smallint[], false, '23:59', NULL, 12, 2, true, ARRAY[:p1, :p2, :p3]::uuid[]);
SELECT t.ok((SELECT bool_and(n = 2) FROM (SELECT count(*) AS n FROM chore_turns WHERE chore_id = :'halls' GROUP BY slot_id) x), 'a shared chore takes the next two each time');
SELECT t.ok((SELECT max(n) - min(n) <= 1 FROM (SELECT count(*) AS n FROM chore_turns WHERE chore_id = :'halls' GROUP BY person_id) x), 'and the turns come out even');
SELECT t.ok((SELECT bool_and(closes_at = due_at + interval '12 hours') FROM chore_turns WHERE chore_id = :'halls'), 'a set closing time is used');
-- everyone, every time
SELECT save_chore_schedule(:'halls', ARRAY[0,1,2,3,4,5,6]::smallint[], false, '23:59', NULL, NULL, 1, false, ARRAY[:p2, :p3]::uuid[]);
SELECT t.ok((SELECT bool_and(n = 2) AND count(*) >= 14 FROM (SELECT count(*) AS n FROM chore_turns WHERE chore_id = :'halls' GROUP BY planned_for) x) AND NOT EXISTS (SELECT 1 FROM chore_turns WHERE chore_id = :'halls' AND person_id = :p1), 'the same people every time, when the chore does not rotate; the old schedule''s turns are gone');

-- ── trash follows the pickup days, in a window past midnight ──
SELECT save_chore_schedule(:'trash', '{}', true, '00:00', '18:00', 7, 1, true, ARRAY[:p2, :p3]::uuid[]);
SELECT t.ok((SELECT count(*) BETWEEN 4 AND 5 AND bool_and(extract(dow FROM planned_for) IN (1, 4)) FROM chore_turns WHERE chore_id = :'trash'), 'trash falls on the day before each pickup day');
SELECT t.ok((SELECT bool_and((opens_at AT TIME ZONE 'America/New_York')::time = '18:00' AND (due_at AT TIME ZONE 'America/New_York') = (planned_for + 1)::timestamp AND closes_at = due_at + interval '7 hours') FROM chore_turns WHERE chore_id = :'trash'), 'its window runs from 6 pm to midnight and it closes for good at 7 am');
SELECT save_chore_settings(:chapter, 'fines', false, 60, 'off', ARRAY[3]::smallint[]);
SELECT t.ok((SELECT count(*) BETWEEN 2 AND 3 AND bool_and(extract(dow FROM planned_for) = 2) FROM chore_turns WHERE chore_id = :'trash' AND COALESCE(opens_at, due_at) > now()), 'changing the pickup days moves the chore that follows them');

-- ── changing a schedule keeps what has been acted on ──
SELECT id AS first FROM chore_turns WHERE chore_id = :'kitchen' AND person_id = :p2 ORDER BY due_at LIMIT 1 \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], NULL, now() + interval '3 days', NULL) AS byhand \gset
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT mark_chore_done(:'first', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_schedule(:'kitchen', '{}', false, '21:00', NULL, NULL, 1, true, ARRAY[:p1]::uuid[]);
SELECT t.ok((SELECT count(*) = 2 FROM chore_turns WHERE chore_id = :'kitchen') AND EXISTS (SELECT 1 FROM chore_turns WHERE id = :'first') AND EXISTS (SELECT 1 FROM chore_turns WHERE slot_id = :'byhand'), 'taking the schedule away removes untouched future turns, but not one already done or one given by hand');

-- ── a retired chore, and someone who left ──
SELECT save_chore_schedule(:'kitchen', ARRAY[0,1,2,3,4,5,6]::smallint[], false, '23:59', NULL, NULL, 1, true, ARRAY[:p2, :p3]::uuid[]);
RESET ROLE;
UPDATE group_memberships SET ended_at = now() WHERE group_id = :chapter AND person_id = :p3;
DELETE FROM chore_turns WHERE chore_id = :'kitchen' AND planned_for IS NOT NULL AND status = 'todo';
UPDATE chores SET planned_through = NULL, rotation_next = 0 WHERE id = :'kitchen';
UPDATE chores SET is_active = false WHERE id = :'halls';
UPDATE chores SET planned_through = NULL WHERE id = :'halls';
SELECT count(*) AS halls_before FROM chore_turns WHERE chore_id = :'halls' \gset
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT fill_chore_turns(:chapter);
SELECT t.ok(NOT EXISTS (SELECT 1 FROM chore_turns WHERE chore_id = :'kitchen' AND planned_for IS NOT NULL AND status = 'todo' AND person_id = :p3) AND EXISTS (SELECT 1 FROM chore_turns WHERE chore_id = :'kitchen' AND planned_for IS NOT NULL AND status = 'todo' AND person_id = :p2), 'someone who has left the group is passed over');
SELECT t.ok((SELECT count(*) FROM chore_turns WHERE chore_id = :'halls') = :halls_before, 'a retired chore gets no new turns');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'fill_chore_turns(uuid)', 'execute') AND NOT has_function_privilege('anon', 'save_chore_schedule(uuid, smallint[], boolean, time, time, integer, integer, boolean, uuid[])', 'execute') AND NOT has_function_privilege('anon', 'save_chore_settings(uuid, text, boolean, integer, text, smallint[])', 'execute') AND NOT has_function_privilege('authenticated', 'chore_zone(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'chore_replan(uuid)', 'execute'), 'the public key cannot call the schedule functions');
