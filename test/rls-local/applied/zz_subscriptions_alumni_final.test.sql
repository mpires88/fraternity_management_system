-- 20261227000008_prices_and_alumni_final.sql
-- Chapter 6a…01: bb…01 admin (login aa…01), bb…02 member, bb…03 alumnus.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
SELECT t.ok((SELECT price_per_member_cents = 500 AND minimum_cents = 12500 AND yearly_months = 10 FROM subscription_plans WHERE name = 'Complete'), 'Complete is $5 a member a month, so $50 a member for a year paid up front');
SELECT t.ok((SELECT flat_price_cents = 10000 AND yearly_months = 10 FROM subscription_plans WHERE name = 'Oversight'), 'Oversight is $100 a month, so $1,000 for a year paid up front');

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) < 0, 'a chapter admin cannot make an alumnus a current member again');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000003' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) = 1, 'but can still expel one');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = role_type_id WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) = 1, 'and change other things about them');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'a current member can be made an alumnus');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = :chapter AND person_id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) < 0, 'and that cannot be undone by the chapter');
-- the way round: end the alumni record and add them afresh
UPDATE group_memberships SET ended_at = now() WHERE group_id = :chapter AND person_id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000002', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) < 0, 'nor by removing them and adding them again');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) = 1, 'someone new can still be added as a current member');
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT platform_set_member_status(:chapter, 'bb000000-0000-0000-0000-000000000003', '5a000000-0000-0000-0000-000000000002');
SELECT platform_set_member_status(:chapter, 'bb000000-0000-0000-0000-000000000003', '5a000000-0000-0000-0000-000000000001');
RESET ROLE;
SELECT t.ok((SELECT sd.slug = 'active' FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id WHERE gm.group_id = :chapter AND gm.person_id = 'bb000000-0000-0000-0000-000000000003' AND gm.ended_at IS NULL), 'a platform admin can make an alumnus a current member again');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT platform_set_member_status('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', '5a000000-0000-0000-0000-000000000001')$$) < 0, 'a chapter admin cannot use the platform admin''s way');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('authenticated', 'alumni_is_final()', 'execute') AND NOT has_function_privilege('anon', 'platform_set_member_status(uuid, uuid, uuid)', 'execute'), 'the trigger function is closed and the public key cannot use the platform admin''s way');
