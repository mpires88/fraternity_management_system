-- 20261228000001_chores.sql: chores, turns, checking, misses, the tally.
-- Chapter 6a…01: bb…01 admin (manages the house), bb…02 and bb…03 members.
-- aa…04 admins another group; aa…09 is in no group. Logins are aa…NN.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
\set term '''3a000000-0000-0000-0000-000000000001'''

BEGIN;
-- ── setting up ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT save_chore('6a000000-0000-0000-0000-000000000001', NULL, 'Kitchen', '{}', false, true, 1000, 500, 10, 5, true)$$) < 0, 'a member cannot set up a chore');
SELECT t.ok(t.rows($$SELECT save_chore_settings('6a000000-0000-0000-0000-000000000001', 'fines', false, 60, 'off', '{}')$$) < 0, 'a member cannot change the chore rules');
SELECT t.ok(t.rows($$INSERT INTO chores (group_id, name) VALUES ('6a000000-0000-0000-0000-000000000001', 'x')$$) < 0, 'nobody writes a chore directly');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$SELECT save_chore('6a000000-0000-0000-0000-000000000001', NULL, 'Kitchen', '{}', false, true, 1000, 500, 10, 5, true)$$) < 0, 'an admin of another group cannot set up a chore here');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', false, 60, 'off', '{}');
SELECT t.ok((SELECT consequence FROM chore_settings WHERE group_id = :chapter) = 'fines', 'the house manager sets the rules');
SELECT t.ok(t.rows($$SELECT save_chore('6a000000-0000-0000-0000-000000000001', NULL, 'Bad', '{}', false, true, 1000, 1000, 0, 0, true)$$) < 0, 'a reward as large as the penalty is refused');
SELECT save_chore(:chapter, NULL, 'Kitchen cleanup', ARRAY['Counters wiped', 'Floor swept'], false, true, 1000, 500, 10, 5, true) AS kitchen \gset
SELECT save_chore(:chapter, NULL, 'Trash', '{}', false, false, 1000, 500, 10, 5, true) AS trash \gset
SELECT t.ok((SELECT count(*) FROM chores WHERE group_id = :chapter) = 2, 'the house manager adds chores');

SELECT t.ok(t.rows(format($$SELECT add_chore_turn(%L, ARRAY['bb000000-0000-0000-0000-000000000009']::uuid[], NULL, now() + interval '1 day', NULL)$$, :'kitchen')) < 0, 'someone outside the group cannot be given a chore');
SELECT t.ok(t.rows(format($$SELECT add_chore_turn(%L, ARRAY['bb000000-0000-0000-0000-000000000002']::uuid[], NULL, now() - interval '1 hour', NULL)$$, :'kitchen')) < 0, 'a turn cannot be made with a deadline in the past');
-- a shared kitchen turn for 2 and 3, due tomorrow, closing a day later
SELECT add_chore_turn(:'kitchen', ARRAY[:p2, :p3]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS slot \gset
SELECT t.ok((SELECT count(*) = 2 AND bool_and(penalty_cents = 1000 AND needs_check AND term_id = :term) FROM chore_turns WHERE slot_id = :'slot'), 'a shared turn is one row each, with the chore''s rules and the term copied');
SELECT id AS k2 FROM chore_turns WHERE slot_id = :'slot' AND person_id = :p2 \gset
SELECT id AS k3 FROM chore_turns WHERE slot_id = :'slot' AND person_id = :p3 \gset
-- trash for 2, in a window that opens in an hour
SELECT add_chore_turn(:'trash', ARRAY[:p2]::uuid[], now() + interval '1 hour', now() + interval '6 hours', now() + interval '12 hours') AS tslot \gset
SELECT id AS t2 FROM chore_turns WHERE slot_id = :'tslot' \gset
-- changing the chore afterwards leaves the turn as it was
SELECT save_chore(:chapter, :'kitchen', 'Kitchen cleanup', '{}', false, true, 2000, 500, 10, 5, true);
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', NULL) AS dslot \gset
SELECT t.ok((SELECT closes_at = due_at + interval '7 days' FROM chore_turns WHERE slot_id = :'dslot'), 'with no closing time a plain deadline leaves a week to do it late');
SELECT remove_chore_turn((SELECT id FROM chore_turns WHERE slot_id = :'dslot'));
SELECT t.ok((SELECT penalty_cents FROM chore_turns WHERE id = :'k2') = 1000, 'changing a chore does not change turns already given out');

-- ── who sees what ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM chore_turns) = 2, 'a member sees only their own turns');
SELECT t.ok((SELECT count(*) FROM chores) = 2, 'a member sees the group''s chores');
SELECT t.ok(chore_slot_partners(ARRAY[:'slot']::uuid[]) -> 0 ->> 'full_name' = 'Chapter Alumnus', 'a member is told who shares the turn');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM chore_turns) = 0 AND (SELECT count(*) FROM chores) = 0, 'someone in another group sees nothing');
SELECT t.ok(chore_slot_partners(ARRAY[:'slot']::uuid[]) = '[]'::jsonb, 'and is not told who shares a turn');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM chore_turns) = 3, 'the house manager sees every turn');

-- ── marking done ──
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, NULL)$$, :'k2')) < 0, 'nobody marks another person''s turn');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, NULL)$$, :'t2')) < 0, 'a chore with a window cannot be marked before it opens');
SELECT t.ok(t.rows(format($$UPDATE chore_turns SET status = 'done' WHERE id = %L$$, :'k2')) <= 0, 'a turn cannot be changed directly');
SELECT t.ok(mark_chore_done(:'k2', ' out of spray ', NULL) = 'waiting', 'a chore that needs a check waits for one');
SELECT t.ok((SELECT done_note FROM chore_turns WHERE id = :'k2') = 'out of spray', 'the note is kept');
SELECT t.ok(t.rows(format($$SELECT check_chore(%L)$$, :'k2')) < 0, 'a member cannot check their own chore');
SELECT undo_chore_done(:'k2');
SELECT t.ok((SELECT status FROM chore_turns WHERE id = :'k2') = 'todo', 'it can be undone while it waits');
SELECT mark_chore_done(:'k2', NULL, NULL);

-- ── checking and sending back ──
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT send_chore_back(%L, '', now() + interval '1 day')$$, :'k2')) < 0, 'sending back needs a reason');
SELECT t.ok(t.rows(format($$SELECT send_chore_back(%L, 'Floor', now() - interval '1 hour')$$, :'k2')) < 0, 'and a new deadline in the future');
SELECT send_chore_back(:'k2', 'The floor still needs sweeping.', now() + interval '3 days');
SELECT t.ok((SELECT status = 'sent_back' AND closes_at >= fix_by FROM chore_turns WHERE id = :'k2'), 'a chore sent back gets extra time');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT mark_chore_done(:'k2', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT check_chore(:'k2');
SELECT t.ok((SELECT status = 'done' AND checked_by = :p1 FROM chore_turns WHERE id = :'k2'), 'the house manager checks it off');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format($$SELECT undo_chore_done(%L)$$, :'k2')) < 0, 'a checked chore cannot be undone');

-- ── a chore that counts when marked ──
RESET ROLE;
UPDATE chore_turns SET opens_at = now() - interval '1 hour' WHERE id = :'t2';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(mark_chore_done(:'t2', NULL, NULL) = 'done', 'a chore with no check counts as soon as it is marked');
SELECT undo_chore_done(:'t2');
SELECT t.ok((SELECT status FROM chore_turns WHERE id = :'t2') = 'todo', 'and can be undone until it closes');

-- ── misses ──
-- the window closes with nothing done: the app records the miss at that time
RESET ROLE;
UPDATE chore_turns SET opens_at = now() - interval '7 hours', due_at = now() - interval '1 hour' WHERE id = :'t2';
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(settle_chore_turns(:chapter) = 0, 'someone outside the group settles nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(settle_chore_turns(:chapter) = 1, 'a window that closed is recorded as a miss');
SELECT t.ok((SELECT status = 'missed' AND missed_by IS NULL AND missed_at = due_at FROM chore_turns WHERE id = :'t2'), 'by the app, at the time the window closed');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, NULL)$$, :'t2')) < 0, 'a missed chore cannot be marked done');
-- no window: late is allowed until a manager calls it
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '1 hour' WHERE id = :'k3';
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(settle_chore_turns(:chapter) = 0, 'a chore with no window is not a miss when its deadline passes');
SELECT t.ok(t.rows(format($$SELECT mark_chore_missed(%L)$$, :'k3')) < 0, 'a member cannot mark a chore missed');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT remove_chore_turn(%L)$$, :'k2')) < 0, 'a turn that has been done cannot be removed');
SELECT mark_chore_missed(:'k3');
SELECT t.ok((SELECT status = 'missed' AND missed_by = :p1 FROM chore_turns WHERE id = :'k3'), 'the house manager marks it missed by hand');

-- ── the tally and excusing ──
SELECT t.ok((SELECT (r ->> 'cents')::int = -1000 AND (r ->> 'missed')::int = 1 AND (r ->> 'done')::int = 1 FROM jsonb_array_elements(chore_tally(:chapter, :term)) r WHERE r ->> 'person_id' = 'bb000000-0000-0000-0000-000000000002'), 'the tally counts a miss against the person and their done turns');
SELECT t.ok(jsonb_array_length(chore_tally(:chapter, :term)) = 2, 'the house manager sees everyone''s tally');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(jsonb_array_length(chore_tally(:chapter, :term)) = 1, 'a member sees only their own tally');
SELECT t.ok(t.rows(format($$SELECT excuse_chore(%L, 'ill')$$, :'k3')) < 0, 'a member cannot excuse their own miss');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT excuse_chore(:'k3', 'Was ill');
SELECT t.ok((SELECT (r ->> 'cents')::int = 0 AND (r ->> 'excused')::int = 1 FROM jsonb_array_elements(chore_tally(:chapter, :term)) r WHERE r ->> 'person_id' = 'bb000000-0000-0000-0000-000000000003'), 'an excused miss comes off the tally');
SELECT excuse_chore(:'k3', NULL);
SELECT t.ok((SELECT excused_at IS NULL FROM chore_turns WHERE id = :'k3'), 'an excuse can be taken back');

-- ── closing for good, and sent-back time running out ──
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s2 \gset
SELECT id AS late FROM chore_turns WHERE slot_id = :'s2' \gset
SELECT remove_chore_turn(:'late');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM chore_turns WHERE id = :'late'), 'an untouched turn can be removed');
SELECT add_chore_turn(:'kitchen', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s3 \gset
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '2 days', closes_at = now() - interval '1 day' WHERE slot_id = :'s3';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT settle_chore_turns(:chapter);
SELECT t.ok((SELECT status = 'missed' AND missed_at = closes_at FROM chore_turns WHERE slot_id = :'s3'), 'any chore is a miss once it closes for good');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'mark_chore_done(uuid, text, text)', 'execute') AND NOT has_function_privilege('anon', 'settle_chore_turns(uuid)', 'execute') AND NOT has_function_privilege('anon', 'chore_tally(uuid, uuid)', 'execute'), 'the public key cannot call the chore functions');
SELECT t.ok(NOT has_function_privilege('authenticated', 'chores_i_manage(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'chore_term_for(uuid, timestamptz)', 'execute'), 'the internal helpers are closed');
