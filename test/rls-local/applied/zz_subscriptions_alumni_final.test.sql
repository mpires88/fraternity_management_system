-- 20261227000008 (prices) and 20261227000009_member_return_limit.sql
-- Chapter 6a…01: bb…01 admin (login aa…01), bb…02 member, bb…03 alumnus.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
SELECT t.ok((SELECT price_per_member_cents = 500 AND minimum_cents = 12500 AND yearly_months = 10 FROM subscription_plans WHERE name = 'Complete'), 'Complete is $5 a member a month, so $50 a member for a year paid up front');
SELECT t.ok((SELECT flat_price_cents = 10000 AND yearly_months = 10 FROM subscription_plans WHERE name = 'Oversight'), 'Oversight is $100 a month, so $1,000 for a year paid up front');

BEGIN;
-- bb…02 becomes an alumnus; bb…09 joins the chapter as an alumnus
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002';
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000002');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003';
SELECT t.ok((SELECT count(*) = 1 FROM membership_returns WHERE group_id = :chapter AND returned_by = 'bb000000-0000-0000-0000-000000000001'), 'a chapter admin can make an alumnus a current member again, and it is recorded');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003';
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003';
SELECT t.ok((SELECT count(*) = 2 FROM membership_returns WHERE group_id = :chapter), 'and a second time, to fix a mistake');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) < 0, 'a third return within 90 days is refused');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000003' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000009'$$) = 1, 'an alumnus can still be expelled');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000003' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000009';
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000009'$$) < 0, 'an expelled member coming back counts as a return too');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) = 1, 'making someone an alumnus is never limited');
-- the gap: remove someone outright, then add them again
UPDATE group_memberships SET ended_at = now() WHERE group_id = :chapter AND person_id = 'bb000000-0000-0000-0000-000000000003';
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000003', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) < 0, 'a removed current member added again counts as a return');
SELECT t.ok(t.rows($$UPDATE group_memberships SET ended_at = NULL WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000003'$$) < 0, 'so does opening their ended membership again');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000001', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) = 1, 'a second role for a current member is not a return');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000005', '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000001')$$) = 1, 'someone new to the group is not a return');
SELECT t.ok(t.rows($$INSERT INTO membership_returns (group_id, person_id) VALUES ('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002')$$) < 0 AND t.rows($$DELETE FROM membership_returns$$) < 0, 'an admin cannot write or clear the record of returns');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) = 0 FROM membership_returns), 'an ordinary member does not see the record');
RESET ROLE;
UPDATE membership_returns SET returned_at = now() - interval '91 days' WHERE id = (SELECT id FROM membership_returns ORDER BY returned_at, id LIMIT 1);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'once a return is more than 90 days old there is room for another');
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT platform_set_member_status(:chapter, 'bb000000-0000-0000-0000-000000000002', '5a000000-0000-0000-0000-000000000001');
SELECT platform_set_member_status(:chapter, 'bb000000-0000-0000-0000-000000000009', '5a000000-0000-0000-0000-000000000001');
RESET ROLE;
SELECT t.ok((SELECT count(*) = 2 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id WHERE gm.group_id = :chapter AND gm.person_id IN ('bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000009') AND sd.slug = 'active') AND (SELECT count(*) = 2 FROM membership_returns WHERE group_id = :chapter), 'a platform admin is not limited and is not counted');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT platform_set_member_status('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000003', '5a000000-0000-0000-0000-000000000001')$$) < 0, 'a chapter admin cannot use the platform admin''s way');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('authenticated', 'member_return_limit()', 'execute') AND NOT has_function_privilege('anon', 'platform_set_member_status(uuid, uuid, uuid)', 'execute'), 'the trigger function is closed and the public key cannot use the platform admin''s way');
