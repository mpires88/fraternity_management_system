-- 20261228000007_chore_notices.sql: the server's chore timer and swap brief.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'none', true, 60, 'ask', '{}');
SELECT save_chore(:chapter, NULL, 'Kitchen', '{}', false, true, 0, 0, 0, 0, true) AS kitchen \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '10 hours', NULL) AS s_soon \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '2 hours', NULL) AS s_near \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], now() - interval '1 hour', now() + interval '5 hours', now() + interval '12 hours') AS s_open \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], NULL, now() + interval '5 days', NULL) AS s_far \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], now() + interval '1 hour', now() + interval '2 hours', now() + interval '9 hours') AS s_miss \gset
-- make the last one a window that has already closed
RESET ROLE;
UPDATE chore_turns SET opens_at = now() - interval '3 hours', due_at = now() - interval '1 hour' WHERE slot_id = :'s_miss';

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT * FROM run_chore_timer(true)$$) < 0, 'a member cannot run the timer');
RESET ROLE;
SELECT t.ok(NOT has_function_privilege('authenticated', 'run_chore_timer(boolean)', 'execute') AND NOT has_function_privilege('anon', 'run_chore_timer(boolean)', 'execute') AND has_function_privilege('service_role', 'run_chore_timer(boolean)', 'execute') AND NOT has_function_privilege('authenticated', 'chore_settle_core(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'chore_fill_core(uuid)', 'execute') AND NOT has_function_privilege('anon', 'chore_swap_brief(uuid)', 'execute'), 'only the server can run the timer; the internal functions are closed');

CREATE TEMP TABLE run1 AS SELECT * FROM run_chore_timer(true);
GRANT SELECT ON run1 TO PUBLIC;
SELECT t.ok((SELECT status = 'missed' FROM chore_turns WHERE slot_id = :'s_miss'), 'the timer records a miss without anyone opening the page');
SELECT t.ok((SELECT count(*) FROM run1 WHERE kind = 'coming') = 1 AND (SELECT person_id = :p2 FROM run1 WHERE kind = 'coming'), 'the daily run gives a heads-up for a turn due within a day, and not for one five days off');
SELECT t.ok((SELECT count(*) FROM run1 WHERE kind = 'open') = 2, 'an open window and a deadline within three hours are each told once');
SELECT t.ok((SELECT count(*) FROM run1 WHERE kind = 'missed') = 1 AND (SELECT person_id = :p2 FROM run1 WHERE kind = 'missed'), 'the person is told of a miss the app recorded');
SELECT t.ok((SELECT count(*) FROM run1 WHERE kind = 'grabs') >= 2 AND NOT EXISTS (SELECT 1 FROM run1 WHERE kind = 'grabs' AND person_id = :p2), 'a missed chore on offer is told to the other members, not to the person who missed it');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM run1 WHERE kind = 'grabs' AND person_id = 'bb000000-0000-0000-0000-000000000009'), 'and to nobody outside the group');

CREATE TEMP TABLE run2 AS SELECT * FROM run_chore_timer(true);
SELECT t.ok((SELECT count(*) FROM run2) = 0, 'a second run sends nothing again');

-- a miss marked by hand is told by the app, not the timer
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT id AS far FROM chore_turns WHERE slot_id = :'s_far' \gset
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '1 minute', closes_at = now() + interval '1 day' WHERE id = :'far';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_missed(:'far');
RESET ROLE;
CREATE TEMP TABLE run3 AS SELECT * FROM run_chore_timer(false);
SELECT t.ok(NOT EXISTS (SELECT 1 FROM run3 WHERE kind = 'missed'), 'a miss marked by hand is not told a second time by the timer');
SELECT t.ok(EXISTS (SELECT 1 FROM run3 WHERE kind = 'grabs' AND turn_id = :'far'), 'but it is still offered to the group');

-- with offers off nothing is announced
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'none', false, 60, 'ask', '{}');
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], NULL, now() + interval '3 days', NULL) AS s_off \gset
RESET ROLE;
UPDATE chore_turns SET status = 'missed', missed_at = now(), due_at = now() - interval '1 minute', closes_at = now() + interval '1 day' WHERE slot_id = :'s_off';
CREATE TEMP TABLE run4 AS SELECT * FROM run_chore_timer(false);
SELECT t.ok(NOT EXISTS (SELECT 1 FROM run4 WHERE kind = 'grabs'), 'with offers turned off nothing is announced');

-- members still settle and fill through the page
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(settle_chore_turns(:chapter) >= 0 AND fill_chore_turns(:chapter) >= 0, 'a member opening the page still records misses and fills turns');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(settle_chore_turns(:chapter) = 0 AND fill_chore_turns(:chapter) = 0, 'someone in another group still cannot');

-- swap brief
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '6 days', NULL) AS sx \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], NULL, now() + interval '9 days', NULL) AS sy \gset
SELECT id AS x FROM chore_turns WHERE slot_id = :'sx' \gset
SELECT id AS y FROM chore_turns WHERE slot_id = :'sy' \gset
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT request_chore_swap(:'x', :'y', NULL) AS sw \gset
SELECT t.ok(chore_swap_brief(:'sw') ->> 'chore_name' = 'Kitchen' AND chore_swap_brief(:'sw') ->> 'status' = 'asked', 'the asker can read what a swap notice needs');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(chore_swap_brief(:'sw') ->> 'to_person_id' = 'bb000000-0000-0000-0000-000000000003', 'so can the brother asked');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(chore_swap_brief(:'sw') IS NULL, 'nobody else can');
ROLLBACK;
