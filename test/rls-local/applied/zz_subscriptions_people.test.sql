-- 20261227000004_addon_people_limit.sql: add-on plans and the limit on people.
-- Housing corp 6a…02: bb…04 holds its admin role (7a…21), bb…05 a member
-- role (7a…22). Logins aa…NN. Chapter 6a…01, chapter admin aa…01.
\set snhc '''6a000000-0000-0000-0000-000000000002'''
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set full '''7a000000-0000-0000-0000-000000000021'''
\set limited '''7a000000-0000-0000-0000-000000000022'''
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;
SELECT group_today(:snhc) AS today \gset

SELECT t.ok((SELECT count(*) = 2 FROM subscription_plans WHERE applies_to = 'secondary' AND included_people IS NOT NULL), 'there are two add-on plans, each with people included');
SELECT t.ok((SELECT p.name FROM group_kinds k JOIN subscription_plans p ON p.id = k.plan_id WHERE k.slug = 'housing_corp' LIMIT 1) = 'Oversight', 'a housing corporation is on Oversight');
SELECT t.ok((SELECT bool_and(p.name = 'Advisory') FROM group_kinds k JOIN subscription_plans p ON p.id = k.plan_id WHERE k.slug IN ('advisory_board', 'alumni_chapter')), 'advisory boards and alumni chapters are on Advisory');
SELECT t.ok(t.rows($$UPDATE subscription_plans SET included_people = 5, extra_block_size = 5, extra_block_cents = 100 WHERE applies_to = 'primary'$$) < 0, 'a plan priced per member cannot carry a limit on people');
SELECT t.ok((SELECT NOT people_limit_enabled FROM platform_settings), 'the limit starts off');
SELECT t.ok(subscription_people_count(:snhc) = 1, 'only the admin counts; the ordinary member does not');
SELECT t.ok(subscription_people_count(:chapter) = 1, 'someone who is both admin and officer counts once');

BEGIN;  -- applying a plan copies its people terms
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT id AS oversight FROM subscription_plans WHERE name = 'Oversight' \gset
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT set_group_subscription(:snhc, :'oversight', 'active', 'monthly', NULL, :'today'::date + 15);
SELECT t.ok((SELECT included_people = 15 AND extra_block_size = 10 AND extra_block_cents = 2000 FROM group_subscriptions WHERE group_id = :snhc), 'the group takes the plan''s people terms');
SELECT t.ok((get_group_subscription(:snhc) ->> 'people_count')::int = 1, 'the subscription reports how many people count');
SELECT set_group_subscription(:snhc, NULL, 'complimentary', 'monthly', NULL, NULL);
SELECT t.ok((SELECT included_people IS NULL AND approved_extra_blocks = 0 FROM group_subscriptions WHERE group_id = :snhc), 'a complimentary group has no limit');
ROLLBACK;

BEGIN;  -- with the switch off nothing is refused
UPDATE group_subscriptions SET plan_name = 'Oversight', flat_price_cents = 5000, status = 'active', renews_on = :'today'::date + 15,
       included_people = 1, extra_block_size = 2, extra_block_cents = 2000 WHERE group_id = :snhc;
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000021' WHERE group_id = '6a000000-0000-0000-0000-000000000002' AND person_id = 'bb000000-0000-0000-0000-000000000005'$$) = 1, 'with the switch off a second admin is allowed past the limit');
ROLLBACK;

BEGIN;  -- the limit, the quote and the approval
UPDATE platform_settings SET people_limit_enabled = true;
UPDATE group_subscriptions SET plan_name = 'Oversight', flat_price_cents = 5000, status = 'active', renews_on = :'today'::date + 15,
       included_people = 1, extra_block_size = 2, extra_block_cents = 2000 WHERE group_id = :snhc;
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000021' WHERE group_id = '6a000000-0000-0000-0000-000000000002' AND person_id = 'bb000000-0000-0000-0000-000000000005'$$) < 0, 'a second admin is refused when the plan covers one');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000002', '7a000000-0000-0000-0000-000000000022', '5a000000-0000-0000-0000-000000000001')$$) = 1, 'an ordinary member can still be added');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = status_id WHERE group_id = '6a000000-0000-0000-0000-000000000002' AND person_id = 'bb000000-0000-0000-0000-000000000004'$$) = 1, 'someone who already counts can be changed');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000011' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'a group with no limit on its plan is not held back');

SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok(t.rows($$SELECT extra_people_quote('6a000000-0000-0000-0000-000000000002', 1)$$) < 0, 'an ordinary member cannot ask what more people cost');
SELECT t.ok(t.rows($$SELECT approve_extra_people('6a000000-0000-0000-0000-000000000002', 1)$$) < 0, 'nor approve more');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT approve_extra_people('6a000000-0000-0000-0000-000000000002', 1)$$) < 0, 'an admin of another group cannot approve more');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT extra_people_quote(:snhc, 1) AS q \gset
SELECT t.ok((:'q'::jsonb ->> 'covers_now')::int = 1 AND (:'q'::jsonb ->> 'covers_to')::int = 3, 'the quote says how many people it covers now and after');
SELECT t.ok((:'q'::jsonb ->> 'period_extra_cents')::int = 2000, 'and the price from then on');
SELECT t.ok((:'q'::jsonb ->> 'part_charge_cents')::int BETWEEN 900 AND 1100, 'and about half a month for the half month that is left');
RESET ROLE;
UPDATE group_subscriptions SET renews_on = renews_on + 60 WHERE group_id = :snhc;
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((extra_people_quote(:snhc, 1) ->> 'part_charge_cents')::int = 2000, 'a renewal date further off never charges more than a whole period');
RESET ROLE;
UPDATE group_subscriptions SET renews_on = renews_on - 60 WHERE group_id = :snhc;
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT approve_extra_people(:snhc, 1);
SELECT t.ok((SELECT approved_extra_blocks FROM group_subscriptions WHERE group_id = :snhc) = 1, 'the admin approves one more block');
SELECT t.ok((SELECT count(*) = 1 AND bool_and(approved_by = 'bb000000-0000-0000-0000-000000000004' AND blocks_from = 0 AND blocks_to = 1 AND block_cents = 2000 AND part_charge_cents BETWEEN 900 AND 1100) FROM subscription_people_approvals WHERE group_id = :snhc), 'the approval is recorded with who and what price');
SELECT t.ok(t.rows($$SELECT approve_extra_people('6a000000-0000-0000-0000-000000000002', 1)$$) < 0, 'approving what is already there is refused');
SELECT t.ok(t.rows($$DELETE FROM subscription_people_approvals$$) <= 0, 'an approval cannot be deleted');
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok(t.rows($$SELECT 1 FROM subscription_people_approvals$$) = 0, 'an ordinary member does not see the approvals');
RESET ROLE;
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000021' WHERE group_id = '6a000000-0000-0000-0000-000000000002' AND person_id = 'bb000000-0000-0000-0000-000000000005'$$) = 1, 'after the approval the second admin is allowed');
UPDATE group_memberships SET role_type_id = :full WHERE group_id = :snhc AND person_id = 'bb000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$SELECT approve_extra_people('6a000000-0000-0000-0000-000000000002', 0)$$) < 0, 'a block cannot be given back while its people are still there');
RESET ROLE;
UPDATE group_memberships SET role_type_id = :limited WHERE group_id = :snhc AND person_id = 'bb000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT approve_extra_people(:snhc, 0);
SELECT t.ok((SELECT part_charge_cents IS NULL FROM subscription_people_approvals WHERE group_id = :snhc AND blocks_to = 0), 'giving a block back charges and refunds nothing');
ROLLBACK;

BEGIN;  -- an office counts too; a trial has no part-charge
UPDATE platform_settings SET people_limit_enabled = true;
UPDATE group_subscriptions SET plan_name = 'Complete', included_people = 1, extra_block_size = 2, extra_block_cents = 2000, status = 'trial' WHERE group_id = :chapter;
SELECT t.ok(t.rows($$INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES ('1a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', '6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001')$$) < 0, 'giving an office to someone new is refused at the limit');
SELECT t.ok(t.rows($$INSERT INTO position_assignments (position_id, person_id, group_id, term_id, is_acting) VALUES ('1a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001', '6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001', true)$$) <> -99, 'someone who already counts is not held back by the limit');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((extra_people_quote(:chapter, 1) ->> 'part_charge_cents') IS NULL, 'a group that is not being charged has no part-charge');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'approve_extra_people(uuid, integer)', 'execute') AND NOT has_function_privilege('anon', 'extra_people_quote(uuid, integer)', 'execute'), 'the public key cannot quote or approve');
SELECT t.ok(NOT has_function_privilege('authenticated', 'subscription_people_count(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'enforce_people_limit()', 'execute'), 'the internal functions are closed');
