-- 20261227000006_plan_features.sql: a plan hides what it does not include.
\set snhc '''6a000000-0000-0000-0000-000000000002'''
\set chapter '''6a000000-0000-0000-0000-000000000001'''
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;

SELECT t.ok((SELECT NOT plan_features_enabled FROM platform_settings), 'hiding by plan starts off');

BEGIN;
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT id AS house FROM subscription_plans WHERE name = 'House issues' \gset
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT set_group_subscription(:chapter, :'house', 'active', 'monthly', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_plan_features(:chapter) IS NULL, 'with the switch off a group on a plan is not held back');
RESET ROLE;
UPDATE platform_settings SET plan_features_enabled = true;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_plan_features(:chapter) = ARRAY['members', 'issues'], 'with it on a member gets the plan''s features');
SELECT t.ok(group_plan_features(:snhc) IS NULL, 'and nothing about a group they are not in');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(group_plan_features(:snhc) IS NULL, 'a complimentary group is not held back');
SELECT t.ok(t.rows($$UPDATE platform_settings SET plan_features_enabled = false$$) <= 0, 'a group admin cannot turn the switch');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT set_group_subscription(:chapter, NULL, 'complimentary', 'monthly', NULL, NULL);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(group_plan_features(:chapter) IS NULL, 'made complimentary, the chapter is not held back either');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'group_plan_features(uuid)', 'execute'), 'the public key cannot ask');
