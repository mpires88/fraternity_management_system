-- Phase 20.6b: core offices and office committees. Chapter 6a…01 has one
-- position, Commander 1a…01 (not linked to a core office), admin = person 1,
-- member = person 2. From this setup: Social Chair 1a…05 held by person 2.
CREATE OR REPLACE FUNCTION t.setup_offices() RETURNS void LANGUAGE sql AS $$
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000005','6a000000-0000-0000-0000-000000000001','Social Chair','social-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000005','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
$$;
CREATE OR REPLACE FUNCTION t.committee_of(p uuid) RETURNS subgroups LANGUAGE sql AS $$
  SELECT * FROM subgroups WHERE office_position_id = p
$$;

BEGIN;  -- the core list
SELECT t.ok((SELECT count(*) FROM system_position_roles WHERE is_core) = 8, 'there are eight core offices');
SELECT t.ok((SELECT count(*) FROM system_position_roles WHERE is_core AND requires_feature IS NULL) = 4, 'four of them apply to every group');
SELECT t.ok((SELECT count(*) FROM positions WHERE group_id = '6a000000-0000-0000-0000-000000000001') = 1, 'a group that already existed gets nothing added by itself');
ROLLBACK;

BEGIN;  -- a new group gets the core offices its features call for
INSERT INTO groups (id, organization_id, name, slug, group_type, is_primary, features)
SELECT '6a000000-0000-0000-0000-0000000000f1', organization_id, 'New Board', 'new-board', 'advisory_board', false, '{"house": true}'::jsonb
FROM groups WHERE id = '6a000000-0000-0000-0000-000000000002';
SELECT t.ok((SELECT count(*) FROM positions WHERE group_id = '6a000000-0000-0000-0000-0000000000f1' AND is_locked AND system_role_id IS NOT NULL) = 5, 'the four officers and, with a house, the house manager');
SELECT t.ok((SELECT count(*) FROM positions p JOIN system_position_roles r ON r.id = p.system_role_id WHERE p.group_id = '6a000000-0000-0000-0000-0000000000f1' AND r.slug IN ('social_chair','rush_chair','new_member_educator')) = 0, 'not the ones for features it does not have');
SELECT t.ok((SELECT p.is_presiding_officer FROM positions p JOIN system_position_roles r ON r.id = p.system_role_id WHERE p.group_id = '6a000000-0000-0000-0000-0000000000f1' AND r.slug = 'presiding_officer'), 'its president presides');
ROLLBACK;

BEGIN;  -- an admin sets up core offices in a group that exists
SELECT t.setup_offices();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'treasurer')$$) = -1, 'a member cannot set up a core office');
SELECT t.ok(t.rows($$UPDATE positions SET title = 'Mine' WHERE id = '1a000000-0000-0000-0000-000000000005'$$) <= 0, 'or rename a position');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT set_core_office('6a000000-0000-0000-0000-000000000002', 'treasurer')$$) = -1, 'an admin cannot do it in a group they do not run');
SELECT t.ok(t.rows($$SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'chaplain')$$) = -1, 'only offices on the core list');
SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'presiding_officer', '1a000000-0000-0000-0000-000000000001');
SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'treasurer');
RESET ROLE;
SELECT t.ok((SELECT p.is_locked AND p.is_presiding_officer AND p.title = 'Commander' FROM positions p WHERE p.id = '1a000000-0000-0000-0000-000000000001'), 'an existing position becomes the core office and keeps its title');
SELECT t.ok((SELECT count(*) FROM positions p JOIN system_position_roles r ON r.id = p.system_role_id WHERE p.group_id = '6a000000-0000-0000-0000-000000000001' AND r.slug = 'treasurer' AND p.title = 'Treasurer' AND p.is_locked) = 1, 'a missing one is added under its standard name');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'treasurer')$$) = -1, 'a core office is set up once');
SELECT t.ok(t.rows($$SELECT set_core_office('6a000000-0000-0000-0000-000000000001', 'secretary', '1a000000-0000-0000-0000-000000000001')$$) = -1, 'one position is one core office');
SELECT t.ok(t.rows($$UPDATE positions SET title = 'Eminent Commander' WHERE id = '1a000000-0000-0000-0000-000000000001'$$) = 1, 'a core office can be renamed');
SELECT t.ok(t.rows($$DELETE FROM positions WHERE id = '1a000000-0000-0000-0000-000000000001'$$) <= 0, 'but not deleted');
SELECT t.ok(t.rows($$DELETE FROM positions WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND title = 'Treasurer'$$) <= 0, 'not even one that was never filled');
SELECT t.ok(t.rows($$UPDATE positions SET system_role_id = NULL, is_locked = false WHERE id = '1a000000-0000-0000-0000-000000000001'$$) <= 0, 'and it cannot be unlinked to get around that');
SELECT t.ok(t.rows($$INSERT INTO positions (group_id, title, slug, system_role_id, is_locked) SELECT '6a000000-0000-0000-0000-000000000001', 'Fake', 'fake', id, true FROM system_position_roles WHERE slug = 'secretary'$$) = 1, 'a position added by hand');
INSERT INTO positions (group_id, title, slug, system_role_id, is_locked) SELECT '6a000000-0000-0000-0000-000000000001', 'Fake', 'fake', id, true FROM system_position_roles WHERE slug = 'secretary';
RESET ROLE;
SELECT t.ok((SELECT system_role_id IS NULL AND NOT is_locked FROM positions WHERE slug = 'fake'), 'is never a core office, whatever was sent');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE positions SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE slug = 'fake'$$) <= 0, 'a position cannot move to another group');
SELECT t.ok(t.rows($$DELETE FROM positions WHERE slug = 'fake'$$) = 1, 'an ordinary position can still be deleted');
ROLLBACK;

BEGIN;  -- the "has a committee" switch
SELECT t.setup_offices();
SELECT t.ok(t.committee_of('1a000000-0000-0000-0000-000000000005') IS NULL, 'an office has no committee until the switch is on');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE positions SET has_committee = true WHERE id = '1a000000-0000-0000-0000-000000000005';
RESET ROLE;
SELECT t.ok((SELECT name = 'Social Chair Committee' AND head_position_id = '1a000000-0000-0000-0000-000000000005' AND subgroup_type = 'committee' AND archived_at IS NULL FROM t.committee_of('1a000000-0000-0000-0000-000000000005')), 'switching it on makes one committee, led by the office');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) SELECT id, 'bb000000-0000-0000-0000-000000000003' FROM subgroups WHERE office_position_id = '1a000000-0000-0000-0000-000000000005'$$) = 1, 'the office holder adds its members');
INSERT INTO subgroup_members (subgroup_id, person_id) SELECT id, 'bb000000-0000-0000-0000-000000000003' FROM subgroups WHERE office_position_id = '1a000000-0000-0000-0000-000000000005';
SELECT t.ok(t.rows($$UPDATE positions SET has_committee = false WHERE id = '1a000000-0000-0000-0000-000000000005'$$) <= 0, 'but cannot switch the committee off: that is an admin setting');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE subgroups SET archived_at = now() WHERE office_position_id = '1a000000-0000-0000-0000-000000000005'$$) <= 0, 'the committee is not archived by hand');
SELECT t.ok(t.rows($$UPDATE subgroups SET head_position_id = NULL WHERE office_position_id = '1a000000-0000-0000-0000-000000000005'$$) <= 0, 'and stays led by its office');
SELECT t.ok(t.rows($$UPDATE subgroups SET office_position_id = '1a000000-0000-0000-0000-000000000001' WHERE office_position_id = '1a000000-0000-0000-0000-000000000005'$$) <= 0, 'and cannot be given to another office');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type, office_position_id) VALUES ('6a000000-0000-0000-0000-000000000001','Second','second','committee','1a000000-0000-0000-0000-000000000001')$$) = 1, 'a subgroup made by hand');
INSERT INTO subgroups (group_id, name, slug, subgroup_type, office_position_id) VALUES ('6a000000-0000-0000-0000-000000000001','Second','second','committee','1a000000-0000-0000-0000-000000000001');
RESET ROLE;
SELECT t.ok((SELECT office_position_id IS NULL FROM subgroups WHERE slug = 'second'), 'is never an office committee');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE subgroups SET name = 'Social Committee' WHERE office_position_id = '1a000000-0000-0000-0000-000000000005'$$) = 1, 'an admin can rename it');
UPDATE subgroups SET name = 'Social Committee' WHERE office_position_id = '1a000000-0000-0000-0000-000000000005';
UPDATE positions SET has_committee = false WHERE id = '1a000000-0000-0000-0000-000000000005';
RESET ROLE;
SELECT t.ok((SELECT archived_at IS NOT NULL AND archived_by = 'bb000000-0000-0000-0000-000000000001' FROM t.committee_of('1a000000-0000-0000-0000-000000000005')), 'switching it off archives the committee');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE positions SET has_committee = true WHERE id = '1a000000-0000-0000-0000-000000000005';
RESET ROLE;
SELECT t.ok((SELECT count(*) FROM subgroups WHERE office_position_id = '1a000000-0000-0000-0000-000000000005') = 1, 'switching it on again does not make a second one');
SELECT t.ok((SELECT s.archived_at IS NULL AND s.name = 'Social Committee' AND (SELECT count(*) FROM subgroup_members m WHERE m.subgroup_id = s.id) = 1 FROM t.committee_of('1a000000-0000-0000-0000-000000000005') s), 'the same committee comes back with its name and members');
DELETE FROM position_assignments WHERE position_id = '1a000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
DELETE FROM positions WHERE id = '1a000000-0000-0000-0000-000000000005';
RESET ROLE;
SELECT t.ok((SELECT archived_at IS NOT NULL AND office_position_id IS NULL AND head_position_id IS NULL FROM subgroups WHERE name = 'Social Committee'), 'deleting an ordinary office keeps its committee, archived');
ROLLBACK;

BEGIN;  -- the presiding flag follows the core role (20261221000018)
INSERT INTO positions (id, group_id, title, slug, system_role_id)
SELECT '1a000000-0000-0000-0000-000000000006', '6a000000-0000-0000-0000-000000000001', 'Chair', 'chair', id
FROM system_position_roles WHERE slug = 'presiding_officer';
SELECT t.ok((SELECT is_presiding_officer FROM positions WHERE id = '1a000000-0000-0000-0000-000000000006'), 'a position linked to the presiding role is the presiding office, flag given or not');
UPDATE positions SET is_presiding_officer = false WHERE id = '1a000000-0000-0000-0000-000000000006';
SELECT t.ok((SELECT is_presiding_officer FROM positions WHERE id = '1a000000-0000-0000-0000-000000000006'), 'and stays so while it is linked');
ROLLBACK;
