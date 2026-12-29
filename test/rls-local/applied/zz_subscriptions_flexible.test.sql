-- 20261227000005_flexible_plans.sql: any plan flat or per member, for either
-- kind of group, with who counts toward a people limit as a plan setting.
-- Chapter 6a…01: bb…01 admin, bb…02 member, bb…03 alumnus. Housing corp 6a…02.
\set snhc '''6a000000-0000-0000-0000-000000000002'''
\set chapter '''6a000000-0000-0000-0000-000000000001'''
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;

SELECT t.ok((SELECT applies_to = 'any' AND people_counted = 'everyone' AND flat_price_cents IS NOT NULL AND included_people = 10 AND extra_block_size = 10 AND features @> ARRAY['issues'] FROM subscription_plans WHERE name = 'House issues'), 'there is a House issues plan: flat, for either kind of group, 10 people, everyone counted');

-- what a plan may and may not be
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, flat_price_cents, included_people, extra_block_size, extra_block_cents, people_counted) VALUES ('Flat chapter', 'primary', 4000, 20, 10, 500, 'everyone')$$) = 1, 'a chapter plan can now be a flat price with a limit on people');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, price_per_member_cents, minimum_cents) VALUES ('Per member add-on', 'secondary', 100, 1000)$$) = 1, 'an add-on plan can now be priced per member');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, price_per_member_cents, flat_price_cents) VALUES ('Both', 'any', 100, 1000)$$) < 0, 'a plan cannot have both kinds of price');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to) VALUES ('Neither', 'any')$$) < 0, 'nor neither');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, price_per_member_cents, included_people, extra_block_size, extra_block_cents) VALUES ('Limit per member', 'any', 100, 10, 10, 100)$$) < 0, 'a limit on people needs a flat price');
SELECT t.ok(t.rows($$INSERT INTO subscription_plans (name, applies_to, flat_price_cents, people_counted) VALUES ('Odd', 'any', 100, 'residents')$$) < 0, 'who counts is officers or everyone');

BEGIN;  -- either kind of group can be put on it
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT id AS house FROM subscription_plans WHERE name = 'House issues' \gset
SELECT id AS essentials FROM subscription_plans WHERE name = 'Essentials' \gset
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT set_group_subscription(:chapter, :'house', 'active', 'monthly', NULL, NULL);
SELECT set_group_subscription(:snhc, :'house', 'active', 'monthly', NULL, NULL);
SELECT t.ok((SELECT count(*) = 2 FROM group_subscriptions WHERE group_id IN (:chapter, :snhc) AND plan_name = 'House issues' AND people_counted = 'everyone' AND included_people = 10 AND flat_price_cents = 3000 AND price_per_member_cents IS NULL), 'the chapter and the housing corporation can each buy House issues, and take its terms');
SELECT t.ok(t.rows(format($$SELECT set_group_subscription('6a000000-0000-0000-0000-000000000002', %L, 'active', 'monthly', NULL, NULL)$$, :'essentials')) < 0, 'a chapter-only plan is still refused for another group');
-- who counts
RESET ROLE;
SELECT t.ok(subscription_person_counted(:chapter, 'bb000000-0000-0000-0000-000000000002', NULL, NULL), 'with everyone counted an ordinary member counts');
SELECT t.ok(NOT subscription_person_counted(:chapter, 'bb000000-0000-0000-0000-000000000003', NULL, NULL), 'an alumnus does not');
SELECT t.ok(subscription_people_count(:chapter) = 2 AND subscription_people_count(:snhc) = 2, 'the count is every current member, admins once');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(get_group_subscription(:chapter) ->> 'people_counted' = 'everyone' AND (get_group_subscription(:chapter) ->> 'people_count')::int = 2, 'the chapter admin sees the count and how it is made');
-- moving to a plan that counts officers puts the count back
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT set_group_subscription(:chapter, :'essentials', 'active', 'monthly', NULL, NULL);
RESET ROLE;
SELECT t.ok((SELECT people_counted = 'officers' AND included_people IS NULL FROM group_subscriptions WHERE group_id = :chapter) AND subscription_people_count(:chapter) = 1, 'on a plan that counts officers only the admin counts again');
ROLLBACK;

BEGIN;  -- the limit, when everyone counts
UPDATE platform_settings SET people_limit_enabled = true;
UPDATE group_subscriptions SET plan_name = 'House issues', flat_price_cents = 3000, status = 'active', people_counted = 'everyone',
       included_people = 2, extra_block_size = 10, extra_block_cents = 1000 WHERE group_id = :chapter;
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000002')$$) = 1, 'an alumnus can be added at the limit');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) < 0, 'a third current member is refused when the plan covers two');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) < 0, 'so is an alumnus made a current member again');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = role_type_id WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'someone already counted can be changed');
DO $$ BEGIN
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001');
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('t.msg', SQLERRM, true);
END $$;
SELECT t.ok(current_setting('t.msg') LIKE 'PEOPLE_LIMIT: This group''s plan covers 2 current members and officers, and this would make 3.%', 'the refusal says who is counted');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT approve_extra_people(:chapter, 1);
RESET ROLE;
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) = 1, 'after the chapter admin approves ten more, the member can be added');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('authenticated', 'subscription_people_mode(uuid)', 'execute') AND NOT has_function_privilege('anon', 'subscription_people_words(uuid)', 'execute') AND NOT has_function_privilege('authenticated', 'subscription_people_words(uuid)', 'execute'), 'the new internal functions are closed');
