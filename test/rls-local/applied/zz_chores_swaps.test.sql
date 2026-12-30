-- 20261228000006_chore_swaps.sql: swapping turns.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'none', false, 60, 'off', '{}');
SELECT save_chore(:chapter, NULL, 'Kitchen', '{}', false, true, 0, 0, 0, 0, true) AS kitchen \gset
SELECT save_chore(:chapter, NULL, 'Halls', '{}', false, true, 0, 0, 0, 0, true) AS halls \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', NULL) AS sa \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p3]::uuid[], NULL, now() + interval '8 days', NULL) AS sb \gset
-- The manager's own turn: they cannot give it to themselves (20261230000001),
-- so the rule stands aside here as if another manager had given it.
RESET ROLE;
ALTER TABLE chore_turns DISABLE TRIGGER chore_turn_own_rules;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT add_chore_turn(:'kitchen', ARRAY[:p1]::uuid[], NULL, now() + interval '15 days', NULL) AS sc \gset
RESET ROLE;
ALTER TABLE chore_turns ENABLE TRIGGER chore_turn_own_rules;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT add_chore_turn(:'kitchen', ARRAY[:p2, :p3]::uuid[], NULL, now() + interval '20 days', NULL) AS sshared \gset
SELECT add_chore_turn(:'halls', ARRAY[:p3]::uuid[], NULL, now() + interval '2 days', NULL) AS sh \gset
SELECT id AS a FROM chore_turns WHERE slot_id = :'sa' \gset
SELECT id AS b FROM chore_turns WHERE slot_id = :'sb' \gset
SELECT id AS c FROM chore_turns WHERE slot_id = :'sc' \gset
SELECT id AS h FROM chore_turns WHERE slot_id = :'sh' \gset

-- ── turned off ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(chore_swap_options(:'a') = '[]'::jsonb, 'with swapping off nobody is offered');
SELECT t.ok(t.rows(format($$SELECT request_chore_swap(%L, %L, NULL)$$, :'a', :'b')) < 0, 'and a swap cannot be asked for');

-- ── ask: the other brother first, then a house manager ──
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'none', false, 60, 'ask', '{}');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(jsonb_array_length(chore_swap_options(:'a')) = 2, 'the options are other people''s coming turns of the same chore, not another chore and not a turn both are already on');
SELECT t.ok(chore_swap_options(:'b') = '[]'::jsonb, 'options are only given for your own turn');
SELECT t.ok(t.rows(format($$SELECT request_chore_swap(%L, %L, NULL)$$, :'a', :'h')) < 0, 'a turn of a different chore cannot be traded for');
SELECT t.ok(t.rows(format($$SELECT request_chore_swap(%L, %L, NULL)$$, :'b', :'c')) < 0, 'nobody trades away someone else''s turn');
SELECT t.ok(t.rows(format($$INSERT INTO chore_swaps (group_id, from_turn_id, to_turn_id, from_person_id, to_person_id) VALUES ('6a000000-0000-0000-0000-000000000001', %L, %L, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000003')$$, :'a', :'b')) < 0, 'nobody writes a swap directly');
SELECT request_chore_swap(:'a', :'b', ' away that weekend ') AS s1 \gset
SELECT t.ok((SELECT status = 'asked' AND note = 'away that weekend' FROM chore_swaps WHERE id = :'s1'), 'a swap is asked for');
SELECT t.ok(t.rows(format($$SELECT request_chore_swap(%L, %L, NULL)$$, :'a', :'c')) < 0, 'one swap at a time per turn');
SELECT t.ok(t.rows(format($$SELECT answer_chore_swap(%L, true)$$, :'s1')) < 0, 'the person who asked cannot accept for the other');
SELECT t.ok(chore_swaps_open(:chapter) -> 0 ->> 'role' = 'from', 'the asker sees it as theirs');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(chore_swaps_open(:chapter) = '[]'::jsonb, 'the house manager is not shown it before the other brother has answered');
SELECT t.ok(t.rows(format($$SELECT decide_chore_swap(%L, true)$$, :'s1')) < 0, 'and cannot approve it yet');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM chore_swaps) = 0 AND chore_swaps_open(:chapter) = '[]'::jsonb, 'someone in another group sees no swaps');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(chore_swaps_open(:chapter) -> 0 ->> 'role' = 'to', 'the other brother sees the request');
SELECT t.ok(answer_chore_swap(:'s1', true) = 'accepted', 'his yes sends it on to a house manager');
RESET ROLE;
SELECT t.ok((SELECT person_id = :p2 FROM chore_turns WHERE id = :'a'), 'until then the turn is still the asker''s');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format($$SELECT decide_chore_swap(%L, true)$$, :'s1')) < 0, 'a member cannot approve a swap');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((chore_swaps_open(:chapter) -> 0 ->> 'can_decide')::boolean, 'now the house manager sees it');
SELECT decide_chore_swap(:'s1', true);
SELECT t.ok((SELECT person_id = :p3 FROM chore_turns WHERE id = :'a') AND (SELECT person_id = :p2 FROM chore_turns WHERE id = :'b') AND (SELECT status = 'done' FROM chore_swaps WHERE id = :'s1'), 'with both yeses the two turns switch');

-- ── declined, cancelled, refused ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT request_chore_swap(:'b', :'c', NULL) AS s2 \gset
SELECT cancel_chore_swap(:'s2');
SELECT t.ok((SELECT status FROM chore_swaps WHERE id = :'s2') = 'cancelled', 'the asker can take it back');
SELECT request_chore_swap(:'b', :'c', NULL) AS s3 \gset
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(answer_chore_swap(:'s3', false) = 'declined' AND (SELECT person_id = :p2 FROM chore_turns WHERE id = :'b'), 'a no from the other brother ends it');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT request_chore_swap(:'b', :'a', NULL) AS s4 \gset
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT answer_chore_swap(:'s4', true);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT decide_chore_swap(:'s4', false);
SELECT t.ok((SELECT status = 'refused' FROM chore_swaps WHERE id = :'s4') AND (SELECT person_id = :p2 FROM chore_turns WHERE id = :'b'), 'a no from the house manager leaves the turns as they were');

-- ── free: switches on the other brother's yes ──
SELECT save_chore_settings(:chapter, 'none', false, 60, 'free', '{}');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT request_chore_swap(:'b', :'a', NULL) AS s5 \gset
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT answer_chore_swap(:'s5', true) AS r5 \gset
RESET ROLE;
SELECT t.ok(:'r5' = 'done' AND (SELECT person_id = :p3 FROM chore_turns WHERE id = :'b') AND (SELECT person_id = :p2 FROM chore_turns WHERE id = :'a'), 'when brothers trade freely it switches as soon as he accepts');

-- ── a turn that changed underneath ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT request_chore_swap(:'a', :'c', NULL) AS s6 \gset
SELECT mark_chore_done(:'a', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT answer_chore_swap(%L, true)$$, :'s6')) < 0, 'a swap cannot go through once one of the turns has been started');
SELECT chore_swaps_open(:chapter) AS open6 \gset
SELECT t.ok(:'open6' = '[]' AND (SELECT status = 'void' FROM chore_swaps WHERE id = :'s6'), 'and it is dropped from the list');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'request_chore_swap(uuid, uuid, text)', 'execute') AND NOT has_function_privilege('anon', 'answer_chore_swap(uuid, boolean)', 'execute') AND NOT has_function_privilege('anon', 'decide_chore_swap(uuid, boolean)', 'execute') AND NOT has_function_privilege('anon', 'chore_swaps_open(uuid)', 'execute') AND NOT has_function_privilege('anon', 'chore_swap_options(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'chore_swap_carry_out(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'void_stale_chore_swaps(uuid)', 'execute'), 'the public key cannot call the swap functions, and the internal ones are closed');
