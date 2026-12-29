-- 20261228000002_chore_pickups.sql: a missed chore opens to the group.
-- Chapter 6a…01: bb…01 admin, bb…02 and bb…03 members; aa…04 is elsewhere.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
\set term '''3a000000-0000-0000-0000-000000000001'''

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', false, 60, 'off', '{}');
SELECT save_chore(:chapter, NULL, 'Trash', '{}', false, false, 1000, 500, 10, 5, true) AS trash \gset
SELECT save_chore(:chapter, NULL, 'Kitchen', '{}', false, true, 1000, 500, 10, 5, true) AS kitchen \gset
SELECT add_chore_turn(:'trash', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s1 \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s2 \gset
SELECT id AS t1 FROM chore_turns WHERE slot_id = :'s1' \gset
SELECT id AS t2 FROM chore_turns WHERE slot_id = :'s2' \gset
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '2 hours' WHERE id IN (:'t1', :'t2');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_missed(:'t1');

-- ── the house setting ──
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(chores_up_for_grabs(:chapter) = '[]'::jsonb, 'nothing is offered while the house setting is off');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t1')) < 0, 'and a missed chore cannot be taken');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', true, 60, 'off', '{}');

-- ── what the group is shown ──
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(jsonb_array_length(chores_up_for_grabs(:chapter)) = 1 AND chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'open', 'a missed chore is offered to the group');
SELECT t.ok(chores_up_for_grabs(:chapter)::text NOT LIKE '%bb000000-0000-0000-0000-000000000002%' AND chores_up_for_grabs(:chapter)::text NOT ILIKE '%member%', 'the offer does not say whose chore it was');
SELECT t.ok((SELECT count(*) FROM chore_turns) = 0, 'and the turn itself stays private');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t2')) < 0, 'a chore that is only overdue, not missed, cannot be taken');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(chores_up_for_grabs(:chapter) = '[]'::jsonb, 'someone in another group is shown nothing');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t1')) < 0, 'and cannot take a chore here');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000004', %L)$$, :'t1')) < 0, 'nor by naming their own group');

-- ── taking it ──
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format($$INSERT INTO chore_pickups (turn_id, group_id, person_id, expires_at) VALUES (%L, '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', now() + interval '9 hours')$$, :'t1')) < 0, 'nobody writes a claim directly');
SELECT claim_chore(:chapter, :'t1') AS k3 \gset
SELECT t.ok((SELECT expires_at BETWEEN now() + interval '59 minutes' AND now() + interval '61 minutes' FROM chore_pickups WHERE id = :'k3'), 'whoever takes it has the house''s hour');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'mine', 'it shows as theirs');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'taken', 'others see that it is taken');
SELECT t.ok((SELECT count(*) FROM chore_pickups) = 0, 'but not by whom');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t1')) < 0, 'nobody else can take it meanwhile');
SELECT t.ok(t.rows(format($$SELECT mark_pickup_done(%L, NULL, NULL)$$, :'k3')) < 0, 'nor finish someone else''s claim');

-- ── the hour runs out ──
RESET ROLE;
UPDATE chore_pickups SET expires_at = now() - interval '1 minute' WHERE id = :'k3';
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format($$SELECT mark_pickup_done(%L, NULL, NULL)$$, :'k3')) < 0, 'it cannot be marked done after the time is up');
SELECT settle_chore_turns(:chapter);
SELECT t.ok((SELECT status FROM chore_pickups WHERE id = :'k3') = 'lapsed', 'a claim that ran out goes back to the group');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'barred', 'the person who let it lapse is told they had their try');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t1')) < 0, 'and cannot take the same chore again');
SELECT t.ok((chore_tally(:chapter, :term) -> 0) IS NULL, 'a lapsed claim costs nothing');

-- ── the person who missed it can take it; giving back ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'open', 'it is open again');
SELECT claim_chore(:chapter, :'t1') AS k2 \gset
SELECT give_back_chore(:'k2');
SELECT t.ok((SELECT status FROM chore_pickups WHERE id = :'k2') = 'given_back', 'a claim can be given back');
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t1')) < 0, 'giving it back also uses up the one try');

-- ── finishing: no check needed ──
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT claim_chore(:chapter, :'t1') AS k1 \gset
SELECT t.ok(mark_pickup_done(:'k1', NULL, NULL) = 'done', 'a chore that needs no check counts when the pick-up is marked');
SELECT t.ok((SELECT (r ->> 'picked_up')::int = 1 AND (r ->> 'cents')::int = 500 FROM jsonb_array_elements(chore_tally(:chapter, :term)) r WHERE r ->> 'person_id' = 'bb000000-0000-0000-0000-000000000001'), 'the reward goes on the tally of whoever did it');
SELECT t.ok((SELECT (r ->> 'missed')::int = 1 AND (r ->> 'cents')::int = -1000 FROM jsonb_array_elements(chore_tally(:chapter, :term)) r WHERE r ->> 'person_id' = 'bb000000-0000-0000-0000-000000000002'), 'and the original miss still counts');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(chores_up_for_grabs(:chapter) = '[]'::jsonb, 'a chore that was picked up is no longer offered');

-- ── finishing: with a check, and turned down ──
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_missed(:'t2');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT claim_chore(:chapter, :'t2') AS c3 \gset
SELECT t.ok(mark_pickup_done(:'c3', 'done', NULL) = 'waiting', 'a chore that needs a check waits for one');
SELECT t.ok(t.rows(format($$SELECT check_pickup(%L)$$, :'c3')) < 0, 'a member cannot check their own pick-up');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'waiting', 'it shows as waiting');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(chores_up_for_grabs(:chapter) = '[]'::jsonb, 'a chore waiting for a check is not offered');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT refuse_pickup(%L, ' ')$$, :'c3')) < 0, 'turning a pick-up down needs a reason');
SELECT refuse_pickup(:'c3', 'Floor not swept.');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(chores_up_for_grabs(:chapter) -> 0 ->> 'state' = 'barred' AND (chore_tally(:chapter, :term) -> 0) IS NULL, 'a pick-up turned down earns nothing and cannot be retried');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT claim_chore(:chapter, :'t2') AS c2 \gset
SELECT mark_pickup_done(:'c2', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT check_pickup(:'c2');
SELECT t.ok((SELECT (r ->> 'cents')::int = -1500 AND (r ->> 'picked_up')::int = 1 AND (r ->> 'missed')::int = 2 FROM jsonb_array_elements(chore_tally(:chapter, :term)) r WHERE r ->> 'person_id' = 'bb000000-0000-0000-0000-000000000002'), 'picking up your own missed chore earns the reward but the miss stands');

-- ── closing for good ──
SELECT add_chore_turn(:'trash', ARRAY[:p3]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s4 \gset
SELECT id AS t4 FROM chore_turns WHERE slot_id = :'s4' \gset
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '3 hours', closes_at = now() + interval '20 minutes' WHERE id = :'t4';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_missed(:'t4');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT claim_chore(:chapter, :'t4') AS c4 \gset
RESET ROLE;
SELECT t.ok((SELECT expires_at = (SELECT closes_at FROM chore_turns WHERE id = :'t4') FROM chore_pickups WHERE id = :'c4'), 'a claim never runs past the time the chore closes for good');
UPDATE chore_turns SET closes_at = now() - interval '1 minute' WHERE id = :'t4';
UPDATE chore_pickups SET expires_at = now() - interval '1 minute' WHERE id = :'c4';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT settle_chore_turns(:chapter);
SELECT t.ok(t.rows(format($$SELECT claim_chore('6a000000-0000-0000-0000-000000000001', %L)$$, :'t4')) < 0, 'a chore that has closed for good cannot be taken');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(chores_up_for_grabs(:chapter)) r WHERE r ->> 'turn_id' = :'t4'), 'and is no longer offered');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM chore_pickups) = 6, 'the house manager sees every claim');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'claim_chore(uuid, uuid)', 'execute') AND NOT has_function_privilege('anon', 'chores_up_for_grabs(uuid)', 'execute') AND NOT has_function_privilege('anon', 'mark_pickup_done(uuid, text, text)', 'execute') AND NOT has_function_privilege('anon', 'check_pickup(uuid)', 'execute') AND NOT has_function_privilege('anon', 'refuse_pickup(uuid, text)', 'execute') AND NOT has_function_privilege('anon', 'give_back_chore(uuid)', 'execute'), 'the public key cannot call the pick-up functions');
