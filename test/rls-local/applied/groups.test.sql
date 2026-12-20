-- groups_platform_admin_only.sql: only platform admins add or remove groups;
-- a group's own admins still edit it.
-- People (auth id aa…NN): 1 chapter officer (admin), 2 chapter member,
-- 4 SNHC admin, 9 outsider.
\set new_group 'INSERT INTO groups (organization_id, name, slug, group_type, is_primary) VALUES (''0a000000-0000-0000-0000-000000000001'', ''Side Door'', ''side-door'', ''advisory_board'', false)'

BEGIN;  -- chapter admin
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(:'new_group') <= 0, 'chapter admin cannot add a group');
SELECT t.ok(t.rows($$DELETE FROM groups WHERE id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'chapter admin cannot delete its own group');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'Renamed' WHERE id = '6a000000-0000-0000-0000-000000000001'$$) = 1, 'chapter admin can still edit its own group');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'Renamed' WHERE id = '6a000000-0000-0000-0000-000000000002'$$) <= 0, 'chapter admin cannot edit another group');
SELECT t.ok(t.rows($$UPDATE groups SET slug = 'moved' WHERE id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'chapter admin still cannot change its group''s identity');
ROLLBACK;

BEGIN;  -- plain member
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(:'new_group') <= 0, 'plain member cannot add a group');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'Renamed' WHERE id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'plain member cannot edit the group');
ROLLBACK;

BEGIN;  -- an organization_admins row is no longer a way in
INSERT INTO organization_admins (organization_id, person_id) VALUES ('0a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(:'new_group') <= 0, 'an organization_admins row does not allow adding a group');
SELECT t.ok(t.rows($$DELETE FROM groups WHERE id = '6a000000-0000-0000-0000-000000000003'$$) <= 0, 'an organization_admins row does not allow deleting a group');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'Renamed' WHERE id = '6a000000-0000-0000-0000-000000000002'$$) <= 0, 'an organization_admins row does not allow editing a group');
ROLLBACK;

BEGIN;  -- platform admin
INSERT INTO platform_admins (id, email) VALUES ('aa000000-0000-0000-0000-000000000009', 'p9@test.com');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows(:'new_group') = 1, 'platform admin can add a group');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'Renamed' WHERE id = '6a000000-0000-0000-0000-000000000002'$$) = 1, 'platform admin can edit a group');
ROLLBACK;
