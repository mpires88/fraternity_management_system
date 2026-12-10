-- Membership write hardening: only a group's full-access admins write its
-- memberships.
BEGIN;  -- plain chapter member
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000011' WHERE person_id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'plain member cannot promote themselves to the full-access role');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000003' WHERE person_id = 'bb000000-0000-0000-0000-000000000001'$$) <= 0, 'plain member cannot expel an officer');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000011','5a000000-0000-0000-0000-000000000001')$$) <= 0, 'plain member cannot add people to the group');
ROLLBACK;

BEGIN;  -- SNHC plain member must not be able to make themselves an overseer admin
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000021' WHERE person_id = 'bb000000-0000-0000-0000-000000000005'$$) <= 0, 'plain member of the overseeing group cannot self-promote into oversight');
ROLLBACK;

BEGIN;  -- chapter officer
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE person_id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'admin can still change a member''s status');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001')$$) = 1, 'admin can still add a member');
SELECT t.ok(t.rows($$UPDATE group_memberships SET role_type_id = '7a000000-0000-0000-0000-000000000021' WHERE person_id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'admin cannot assign another group''s role');
SELECT t.ok(t.rows($$UPDATE group_memberships SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE person_id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'a membership cannot be moved to another group');
SELECT t.ok(t.rows($$UPDATE group_memberships SET notes = 'x' WHERE group_id = '6a000000-0000-0000-0000-000000000002'$$) <= 0, 'admin of one group cannot edit another group''s memberships');
ROLLBACK;
