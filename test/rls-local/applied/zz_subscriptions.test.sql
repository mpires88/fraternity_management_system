-- 20261227000001_group_subscriptions.sql: plans and one subscription per group.
-- People (auth id aa…NN): 1 chapter admin, 2 chapter member, 4 SNHC admin,
-- 9 outsider. Groups 6a…01 chapter (primary), 6a…02 housing corp.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set snhc '''6a000000-0000-0000-0000-000000000002'''

SELECT t.ok((SELECT count(*) FROM group_subscriptions) = (SELECT count(*) FROM groups), 'every group has a subscription row');
SELECT t.ok((SELECT bool_and(status = 'complimentary' AND plan_id IS NULL) FROM group_subscriptions), 'every existing group starts complimentary with no plan');
SELECT id AS complete FROM subscription_plans WHERE name = 'Complete' \gset
SELECT id AS addon FROM subscription_plans WHERE name = 'Add-on group' \gset

BEGIN;  -- a new group gets its row
INSERT INTO groups (id, organization_id, name, slug, group_type, is_primary) VALUES ('6a000000-0000-0000-0000-0000000000aa', '0a000000-0000-0000-0000-000000000001', 'Parents Club', 'parents', 'parents_club', false);
SELECT t.ok((SELECT status FROM group_subscriptions WHERE group_id = '6a000000-0000-0000-0000-0000000000aa') = 'complimentary', 'a new group starts complimentary');
ROLLBACK;

BEGIN;  -- chapter admin
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM group_subscriptions) = 1, 'a chapter admin sees only their own group''s subscription');
SELECT t.ok((SELECT count(*) FROM subscription_plans) = 0, 'a chapter admin cannot read the plans list');
SELECT t.ok(get_group_subscription(:chapter) ->> 'status' = 'complimentary', 'a chapter admin can load their subscription');
SELECT t.ok((get_group_subscription(:chapter) ->> 'member_count')::int >= 1, 'the subscription carries a member count');
SELECT t.ok(get_group_subscription(:snhc) IS NULL, 'a chapter admin cannot load the housing corporation''s subscription');
SELECT t.ok(t.rows($$UPDATE group_subscriptions SET status = 'active'$$) <= 0, 'a chapter admin cannot write the subscription directly');
SELECT t.ok(t.rows($$INSERT INTO subscription_payments (group_id, paid_on, amount_cents) VALUES ('6a000000-0000-0000-0000-000000000001', '2027-01-01', 100)$$) <= 0, 'a chapter admin cannot record a payment');
SELECT t.ok(t.rows(format($$SELECT set_group_subscription('6a000000-0000-0000-0000-000000000001', %L, 'active', 'monthly', NULL, NULL)$$, :'complete')) < 0, 'a chapter admin cannot change their own plan');
SELECT t.ok(t.rows($$SELECT list_group_subscriptions()$$) < 0, 'a chapter admin cannot list every subscription');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, flat_price_cents) VALUES ('Mine', 'secondary', 1)$$) <= 0, 'a chapter admin cannot create a plan');
SELECT set_billing_contact(:chapter, '  Pat Treasurer ', ' PAT@Example.com ');
SELECT t.ok((SELECT billing_email FROM group_subscriptions WHERE group_id = :chapter) = 'pat@example.com', 'a chapter admin can set the billing contact');
SELECT t.ok((SELECT billing_name FROM group_subscriptions WHERE group_id = :chapter) = 'Pat Treasurer', 'the billing name is trimmed');
SELECT t.ok(t.rows($$SELECT set_billing_contact('6a000000-0000-0000-0000-000000000001', 'x', 'not-an-email')$$) < 0, 'a bad billing email is refused');
SELECT t.ok(t.rows($$SELECT set_billing_contact('6a000000-0000-0000-0000-000000000002', 'x', 'x@example.com')$$) < 0, 'a chapter admin cannot set another group''s billing contact');
ROLLBACK;

BEGIN;  -- plain member
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM group_subscriptions) = 0, 'a member sees no subscription');
SELECT t.ok((SELECT count(*) FROM subscription_payments) = 0, 'a member sees no payments');
SELECT t.ok(get_group_subscription(:chapter) IS NULL, 'a member cannot load the subscription');
SELECT t.ok(t.rows($$SELECT set_billing_contact('6a000000-0000-0000-0000-000000000001', 'x', 'x@example.com')$$) < 0, 'a member cannot set the billing contact');
ROLLBACK;

BEGIN;  -- housing corp admin sees only their own
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT array_agg(group_id::text) FROM group_subscriptions) = ARRAY['6a000000-0000-0000-0000-000000000002'], 'the housing corporation''s admin sees only its own subscription');
ROLLBACK;

BEGIN;  -- outsider
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM group_subscriptions WHERE group_id IN (:chapter, :snhc)) = 0, 'an outsider sees neither subscription');
ROLLBACK;

BEGIN;  -- platform admin
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM subscription_plans) = 4, 'a platform admin reads the plans');
SELECT t.ok(jsonb_array_length(list_group_subscriptions()) = (SELECT count(*) FROM groups), 'a platform admin lists every group');
SELECT t.ok(t.rows(format($$SELECT set_group_subscription('6a000000-0000-0000-0000-000000000001', %L, 'active', 'monthly', NULL, NULL)$$, :'addon')) < 0, 'an add-on plan cannot be given to the chapter');
SELECT t.ok(t.rows(format($$SELECT set_group_subscription('6a000000-0000-0000-0000-000000000002', %L, 'active', 'monthly', NULL, NULL)$$, :'complete')) < 0, 'a chapter plan cannot be given to an add-on group');
SELECT t.ok(t.rows($$SELECT set_group_subscription('6a000000-0000-0000-0000-000000000001', NULL, 'active', 'monthly', NULL, NULL)$$) < 0, 'a paid status needs a plan');
SELECT set_group_subscription(:chapter, :'complete', 'trial', 'yearly', '2027-06-01', '2028-01-01');
SELECT t.ok((SELECT plan_name = 'Complete' AND price_per_member_cents = 450 AND minimum_cents = 11250 AND status = 'trial' AND billing_period = 'yearly' AND trial_ends_on = '2027-06-01' AND renews_on IS NULL FROM group_subscriptions WHERE group_id = :chapter), 'a trial copies the plan''s terms and keeps only the trial date');
UPDATE subscription_plans SET price_per_member_cents = 900, features = '{}' WHERE id = :'complete';
SELECT t.ok((SELECT price_per_member_cents = 450 AND 'budget' = ANY(features) FROM group_subscriptions WHERE group_id = :chapter), 'changing a plan later does not change an existing subscriber');
SELECT set_group_subscription(:chapter, NULL, 'past_due', 'monthly', NULL, '2027-03-01');
SELECT t.ok((SELECT status = 'past_due' AND past_due_since IS NOT NULL AND price_per_member_cents = 450 AND renews_on = '2027-03-01' FROM group_subscriptions WHERE group_id = :chapter), 'past due records when it began and keeps the terms');
SELECT set_group_subscription(:chapter, NULL, 'active', 'monthly', NULL, '2027-04-01');
SELECT t.ok((SELECT past_due_since IS NULL FROM group_subscriptions WHERE group_id = :chapter), 'paying clears the past-due date');
SELECT set_group_subscription(:chapter, :'complete', 'active', 'monthly', NULL, NULL);
SELECT t.ok((SELECT price_per_member_cents = 900 FROM group_subscriptions WHERE group_id = :chapter), 'choosing the plan again takes its current terms');
SELECT set_group_subscription(:snhc, :'addon', 'active', 'yearly', NULL, '2028-01-01');
SELECT t.ok((SELECT flat_price_cents = 5000 AND price_per_member_cents IS NULL FROM group_subscriptions WHERE group_id = :snhc), 'an add-on group takes the flat price');
SELECT set_group_subscription(:snhc, NULL, 'complimentary', 'monthly', NULL, NULL);
SELECT t.ok((SELECT plan_name IS NULL AND flat_price_cents IS NULL AND renews_on IS NULL FROM group_subscriptions WHERE group_id = :snhc), 'complimentary clears the plan');
SELECT set_group_subscription(:chapter, NULL, 'cancelled', 'monthly', NULL, '2027-05-01');
SELECT t.ok((SELECT status = 'cancelled' AND renews_on = '2027-05-01' FROM group_subscriptions WHERE group_id = :chapter), 'a cancelled subscription keeps the end of its paid period');
SELECT t.ok(t.rows($$DELETE FROM subscription_plans$$) <= 0, 'a plan cannot be deleted, only retired');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, flat_price_cents) VALUES (' essentials ', 'secondary', 1)$$) < 0, 'two plans cannot share a name');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, flat_price_cents, price_per_member_cents) VALUES ('Both', 'primary', 1, 1)$$) < 0, 'a chapter plan cannot carry a flat price');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'get_group_subscription(uuid)', 'execute'), 'the public key cannot load a subscription');
SELECT t.ok(NOT has_function_privilege('authenticated', 'subscription_member_count(uuid)', 'execute'), 'the member count helper is internal');
