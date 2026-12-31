-- 20261230000001_chore_manager_own_turns.sql: a house manager and their own chores.
-- Chapter 6a…01: bb…01 admin (manages the house), bb…02 and bb…03 members.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', true, 60, 'off', '{}');
SELECT save_chore(:chapter, NULL, 'Own rules', '{}', false, true, 1000, 500, 10, 5, true) AS chore \gset
SELECT t.ok(t.rows(format($$SELECT add_chore_turn(%L, ARRAY['bb000000-0000-0000-0000-000000000001']::uuid[], NULL, now() + interval '1 day', NULL)$$, :'chore')) < 0, 'a house manager cannot give a turn to themselves');
SELECT t.ok(t.rows(format($$SELECT add_chore_turn(%L, ARRAY['bb000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002']::uuid[], NULL, now() + interval '1 day', NULL)$$, :'chore')) < 0, 'nor as one of a shared turn');
SELECT add_chore_turn(:'chore', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', NULL);
SELECT t.ok((SELECT count(*) = 1 FROM chore_turns WHERE chore_id = :'chore' AND person_id = :p2), 'they can still give one to someone else');
SELECT t.ok(t.rows(format($$UPDATE chores SET rotation = ARRAY['bb000000-0000-0000-0000-000000000001']::uuid[] WHERE id = %L$$, :'chore')) < 0, 'nobody writes a rotation directly');
RESET ROLE;

-- Another manager (here: the database owner standing in) gives the manager a turn.
SELECT set_config('request.jwt.claim.sub', '', true);
INSERT INTO chore_turns (group_id, chore_id, term_id, slot_id, person_id, due_at, closes_at, requires_photo, needs_check, penalty_cents, reward_cents, penalty_tenths, reward_tenths)
  SELECT :chapter, :'chore', '3a000000-0000-0000-0000-000000000001', gen_random_uuid(), :p1, now() + interval '1 day', now() + interval '8 days', false, true, 1000, 500, 10, 5
  RETURNING id AS mine \gset
SELECT t.ok((SELECT count(*) = 1 FROM chore_turns WHERE id = :'mine'), 'a turn given with no signed-in person is not stopped');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_done(:'mine', NULL, NULL);
SELECT t.ok((SELECT status = 'waiting' FROM chore_turns WHERE id = :'mine'), 'the manager can mark their own turn done, and it waits for a check');
SELECT t.ok(t.rows(format($$SELECT check_chore(%L)$$, :'mine')) < 0, 'but cannot check it off themselves');
SELECT t.ok(t.rows(format($$SELECT send_chore_back(%L, 'again', now() + interval '1 day')$$, :'mine')) < 0, 'nor send it back');
SELECT t.ok((SELECT status = 'waiting' AND checked_at IS NULL FROM chore_turns WHERE id = :'mine'), 'the turn is unchanged');
RESET ROLE;
UPDATE chore_turns SET status = 'todo', done_at = NULL, due_at = now() - interval '1 hour' WHERE id = :'mine';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT mark_chore_missed(%L)$$, :'mine')) < 0, 'nor mark their own turn missed');
RESET ROLE;
UPDATE chore_turns SET status = 'missed', missed_at = now() WHERE id = :'mine';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format($$SELECT excuse_chore(%L, 'busy')$$, :'mine')) < 0, 'nor excuse their own miss');
SELECT t.ok((SELECT excused_at IS NULL FROM chore_turns WHERE id = :'mine'), 'the miss stands');

-- Their own members' turns are checked as before.
SELECT id AS theirs FROM chore_turns WHERE chore_id = :'chore' AND person_id = :p2 \gset
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT mark_chore_done(:'theirs', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT check_chore(:'theirs');
SELECT t.ok((SELECT status = 'done' FROM chore_turns WHERE id = :'theirs'), 'the manager still checks off a member''s turn');
RESET ROLE;
ROLLBACK;
