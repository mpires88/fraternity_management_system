-- office_needs_eligible_status.sql: a position gives nothing while the
-- holder's status forbids holding office.
-- People (auth id aa…NN): 1 chapter officer (Commander), 5 SNHC plain member.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set snhc_officer_setup 'INSERT INTO positions (id, group_id, title, slug) VALUES (''1a000000-0000-0000-0000-000000000002'',''6a000000-0000-0000-0000-000000000002'',''Director'',''director''); INSERT INTO position_assignments (id, position_id, person_id, group_id, term_id) VALUES (''9a000000-0000-0000-0000-000000000001'',''1a000000-0000-0000-0000-000000000002'',''bb000000-0000-0000-0000-000000000005'',''6a000000-0000-0000-0000-000000000002'',''3a000000-0000-0000-0000-000000000001'')'
\set no_office 'UPDATE status_definitions SET override_can_hold_office = false WHERE slug = ''alumni_brother'''
\set make_alumni 'UPDATE group_memberships SET status_id = ''5a000000-0000-0000-0000-000000000002'' WHERE person_id = '

BEGIN;  -- eligible status: the position counts
:snhc_officer_setup;
:no_office;
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM get_my_officer_group_ids()) = 1, 'an active member holding a position is an officer');
SELECT t.ok((SELECT count(*) FROM get_my_position_ids()) = 1, 'an active member holds their position');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'an active officer of the overseeing group sees the roster');
ROLLBACK;

BEGIN;  -- status forbids office: the open assignment gives nothing
:snhc_officer_setup;
:no_office;
:make_alumni 'bb000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM get_my_officer_group_ids()) = 0, 'a status that forbids office: not an officer');
SELECT t.ok((SELECT count(*) FROM get_my_position_ids()) = 0, 'a status that forbids office: holds no position');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'a status that forbids office: no oversight roster');
SELECT t.ok((SELECT count(*) FROM get_my_group_ids()) = 1, 'a status that forbids office: still a member of the group');
ROLLBACK;

BEGIN;  -- the same status without the flag does not restrict
:snhc_officer_setup;
:make_alumni 'bb000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM get_my_officer_group_ids()) = 1, 'a status with no office restriction keeps the position');
ROLLBACK;

BEGIN;  -- a full-access admin is untouched: access comes from the role
:no_office;
:make_alumni 'bb000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM get_my_position_ids()) = 0, 'admin in a no-office status: the position itself gives nothing');
SELECT t.ok((SELECT count(*) FROM get_my_module_admin_group_ids('treasurer')) = 1, 'admin in a no-office status: still a module admin through the role');
ROLLBACK;
