-- officer_cutoff_group_time.sql: "today" for officer access is the date in
-- the group's own time zone.
-- Pacific/Kiritimati (UTC+14) is always a calendar day or two ahead of
-- Etc/GMT+12 (UTC-12), so the same end date is "past" in one and "still
-- ahead" in the other at any moment the test runs.
-- Person 5 = SNHC plain member, made a Director of the SNHC below.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set snhc '''6a000000-0000-0000-0000-000000000002'''
\set snhc_officer_setup 'INSERT INTO positions (id, group_id, title, slug) VALUES (''1a000000-0000-0000-0000-000000000002'',''6a000000-0000-0000-0000-000000000002'',''Director'',''director''); INSERT INTO position_assignments (id, position_id, person_id, group_id, term_id) VALUES (''9a000000-0000-0000-0000-000000000001'',''1a000000-0000-0000-0000-000000000002'',''bb000000-0000-0000-0000-000000000005'',''6a000000-0000-0000-0000-000000000002'',''3a000000-0000-0000-0000-000000000001'')'
\set ends_far_east 'UPDATE position_assignments SET term_end = (now() AT TIME ZONE ''Pacific/Kiritimati'')::date WHERE id = ''9a000000-0000-0000-0000-000000000001'''

BEGIN;  -- the helper itself
UPDATE groups SET settings = '{"general":{"time_zone":"Pacific/Kiritimati"}}' WHERE id = :snhc;
SELECT t.ok(group_today(:snhc) = (now() AT TIME ZONE 'Pacific/Kiritimati')::date, 'group_today follows the group''s time zone');
UPDATE groups SET settings = '{"general":{"time_zone":"Mars/Base"}}' WHERE id = :snhc;
SELECT t.ok(group_today(:snhc) = (now() AT TIME ZONE 'America/New_York')::date, 'an unknown zone falls back to the default');
UPDATE groups SET settings = '{}' WHERE id = :snhc;
SELECT t.ok(group_today(:snhc) = (now() AT TIME ZONE 'America/New_York')::date, 'no zone set falls back to the default');
SELECT t.ok(group_today('00000000-0000-0000-0000-000000000000') = (now() AT TIME ZONE 'America/New_York')::date, 'an unknown group falls back to the default');
ROLLBACK;

BEGIN;  -- the end date has arrived where the group is: access is over
:snhc_officer_setup;
:ends_far_east;
UPDATE groups SET settings = '{"general":{"time_zone":"Pacific/Kiritimati"}}' WHERE id = :snhc;
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM get_my_officer_group_ids()) = 0, 'ended in the group''s zone: not an officer');
SELECT t.ok((SELECT count(*) FROM get_my_position_ids()) = 0, 'ended in the group''s zone: holds no position');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'ended in the group''s zone: no oversight roster');
ROLLBACK;

BEGIN;  -- the same end date is still ahead where this group is: access continues
:snhc_officer_setup;
:ends_far_east;
UPDATE groups SET settings = '{"general":{"time_zone":"Etc/GMT+12"}}' WHERE id = :snhc;
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM get_my_officer_group_ids()) = 1, 'not yet ended in the group''s zone: still an officer');
SELECT t.ok((SELECT count(*) FROM get_my_position_ids()) = 1, 'not yet ended in the group''s zone: holds the position');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'not yet ended in the group''s zone: oversight roster visible');
ROLLBACK;

BEGIN;  -- an overseer's view of the group's officers uses the overseen group's zone
UPDATE position_assignments SET term_end = (now() AT TIME ZONE 'Pacific/Kiritimati')::date WHERE group_id = :chapter;
UPDATE groups SET settings = '{"general":{"time_zone":"Pacific/Kiritimati"}}' WHERE id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000006');
SELECT t.ok((SELECT count(*) FROM persons WHERE id = 'bb000000-0000-0000-0000-000000000001') = 0, 'a supporter no longer sees an officer whose term ended in the chapter''s zone');
ROLLBACK;
BEGIN;
UPDATE position_assignments SET term_end = (now() AT TIME ZONE 'Pacific/Kiritimati')::date WHERE group_id = :chapter;
UPDATE groups SET settings = '{"general":{"time_zone":"Etc/GMT+12"}}' WHERE id = :chapter;
SELECT t.login('aa000000-0000-0000-0000-000000000006');
SELECT t.ok((SELECT count(*) FROM persons WHERE id = 'bb000000-0000-0000-0000-000000000001') = 1, 'a supporter still sees an officer whose term has not ended in the chapter''s zone');
ROLLBACK;
