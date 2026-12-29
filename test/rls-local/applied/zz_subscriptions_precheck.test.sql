-- 20261227000007_people_limit_precheck.sql: asking for room before adding a member.
-- Chapter 6a…01: bb…01 admin, bb…02 member, bb…03 alumnus. Roles 7a…11 admin, 7a…12 member.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set admin_role '''7a000000-0000-0000-0000-000000000011'''
\set member_role '''7a000000-0000-0000-0000-000000000012'''
\set active '''5a000000-0000-0000-0000-000000000001'''
\set alumni '''5a000000-0000-0000-0000-000000000002'''
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;

BEGIN;
UPDATE group_subscriptions SET plan_name = 'House issues', flat_price_cents = 3000, status = 'active', people_counted = 'everyone',
       included_people = 2, extra_block_size = 10, extra_block_cents = 1000 WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(people_limit_refusal(:chapter, NULL, :member_role, :active) IS NULL, 'with the limit switched off there is always room');
RESET ROLE;
UPDATE platform_settings SET people_limit_enabled = true;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(people_limit_refusal(:chapter, NULL, :member_role, :active) LIKE 'PEOPLE_LIMIT: This group''s plan covers 2 current members and officers, and this would make 3.%', 'a new current member is refused before anything is written, in the same words as the real guard');
SELECT t.ok(people_limit_refusal(:chapter, NULL, :member_role, :alumni) IS NULL, 'a new alumnus is not');
SELECT t.ok(people_limit_refusal(:chapter, 'bb000000-0000-0000-0000-000000000002', :admin_role, :active) IS NULL, 'someone who already counts is not');
SELECT t.ok(people_limit_refusal(:chapter, 'bb000000-0000-0000-0000-000000000003', :member_role, :active) IS NOT NULL, 'an alumnus made current again is');
SELECT approve_extra_people(:chapter, 1);
SELECT t.ok(people_limit_refusal(:chapter, NULL, :member_role, :active) IS NULL, 'after the admin approves more there is room');
RESET ROLE;
UPDATE group_subscriptions SET people_counted = 'officers', approved_extra_blocks = 0, included_people = 1 WHERE group_id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(people_limit_refusal(:chapter, NULL, :member_role, :active) IS NULL AND people_limit_refusal(:chapter, NULL, :admin_role, :active) LIKE '%people who hold an office or an admin role%', 'when only officers count, an ordinary member has room and a second admin does not');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(people_limit_refusal(:chapter, NULL, :admin_role, :active) IS NULL, 'someone outside the group learns nothing');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'people_limit_refusal(uuid, uuid, uuid, uuid)', 'execute'), 'the public key cannot ask');
