-- 20261227000003_subscription_lapse.sql: stages of an overdue payment.
-- People (auth id aa…NN): 1 chapter admin, 2 chapter member, 4 SNHC admin,
-- 9 outsider. Groups 6a…01 chapter, 6a…02 housing corp.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set snhc '''6a000000-0000-0000-0000-000000000002'''
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;
SELECT t.ok((SELECT NOT lapse_enabled AND lapse_read_only_days = 14 AND lapse_lock_days = 45 FROM platform_settings), 'lapse starts off, at 14 and 45 days');
SELECT group_today(:chapter) AS today \gset

BEGIN;  -- switch off: an overdue group is untouched
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date - 100, plan_name = 'Complete' WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'ok', 'with the switch off, an overdue group is not limited');
ROLLBACK;

BEGIN;  -- switch on
UPDATE platform_settings SET lapse_enabled = true;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'ok', 'a group that is not overdue is not limited');
ROLLBACK;

BEGIN;
UPDATE platform_settings SET lapse_enabled = true;
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date - 3, plan_name = 'Complete' WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'warning', 'three days overdue is a warning');
SELECT t.ok((group_lapse(:chapter) ->> 'read_only_on')::date = :'today'::date + 11, 'the warning says when read-only starts');
SELECT t.ok((group_lapse(:chapter) ->> 'locks_on')::date = :'today'::date + 42, 'and when the lock starts');
ROLLBACK;

BEGIN;
UPDATE platform_settings SET lapse_enabled = true;
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date - 14, plan_name = 'Complete' WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'read_only', 'fourteen days overdue is read-only');
ROLLBACK;

BEGIN;
UPDATE platform_settings SET lapse_enabled = true;
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date - 45, plan_name = 'Complete' WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'locked', 'forty-five days overdue is locked');
ROLLBACK;

BEGIN;  -- each group on its own; outsiders learn nothing
UPDATE platform_settings SET lapse_enabled = true;
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date - 60, plan_name = 'Add-on group' WHERE group_id = :snhc;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'ok', 'the housing corporation falling behind does not limit the chapter');
SELECT t.ok(group_lapse(:snhc) ->> 'stage' = 'ok', 'someone outside the housing corporation is not told it is overdue');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(group_lapse(:snhc) ->> 'stage' = 'locked', 'the housing corporation itself is locked');
ROLLBACK;

BEGIN;  -- the periods are settings
UPDATE platform_settings SET lapse_enabled = true, lapse_read_only_days = 0, lapse_lock_days = 0;
UPDATE group_subscriptions SET status = 'past_due', past_due_since = :'today'::date, plan_name = 'Complete' WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_lapse(:chapter) ->> 'stage' = 'locked', 'with both periods at zero a group locks the day it is overdue');
ROLLBACK;

SELECT t.ok(t.rows($$UPDATE platform_settings SET lapse_read_only_days = 50, lapse_lock_days = 10$$) < 0, 'the lock cannot come before read-only');
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE platform_settings SET lapse_enabled = true$$) <= 0, 'a chapter admin cannot turn the switch on');
ROLLBACK;
SELECT t.ok(NOT has_function_privilege('anon', 'group_lapse(uuid)', 'execute'), 'the public key cannot ask where a group stands');
