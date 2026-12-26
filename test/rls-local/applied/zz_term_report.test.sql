-- Phase 26.5: the semester report.
-- Fixture: chapter 6a…01, active term 3a…01, bb…01 admin and Commander,
-- bb…02 member with one requirement ("Dues") assigned.
\set g '''6a000000-0000-0000-0000-000000000001'''
\set term '''3a000000-0000-0000-0000-000000000001'''
BEGIN;
INSERT INTO award_types (id, group_id, name) VALUES ('a7000000-0000-0000-0000-0000000000c1', :g, 'Brother of the Year');
INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (:g, 'a7000000-0000-0000-0000-0000000000c1', 'bb000000-0000-0000-0000-000000000002', 2027);

-- an alumnus on the roster
INSERT INTO persons (id, full_name, school_email) VALUES ('bb000000-0000-0000-0000-0000000000d1', 'Old Grad', 'oldgrad@test.com');
INSERT INTO group_memberships (person_id, group_id, status_id) VALUES ('bb000000-0000-0000-0000-0000000000d1', :g, '5a000000-0000-0000-0000-000000000002');
-- The fixture's term (Spring 2027) has not started, so use one that is running today.
INSERT INTO terms (id, group_id, definition_id, name, year, starts_on, ends_on, has_elections, has_budget, has_rollover, has_rush, officer_selection, status) VALUES
  ('3a000000-0000-0000-0000-0000000000d1', :g, '2a000000-0000-0000-0000-000000000001', 'Now', 2026, CURRENT_DATE - 30, CURRENT_DATE + 30, false, false, false, false, 'elected', 'completed'),
  ('3a000000-0000-0000-0000-0000000000d2', :g, '2a000000-0000-0000-0000-000000000001', 'Long ago', 2020, '2020-02-01', '2020-05-31', false, false, false, false, 'elected', 'completed');
\set now '''3a000000-0000-0000-0000-0000000000d1'''
-- one event of the running term that has happened, one still ahead
INSERT INTO events (group_id, term_id, title, starts_at, kind, created_by) VALUES
  ('6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-0000000000d1', 'Held', now() - interval '2 days', 'other', 'bb000000-0000-0000-0000-000000000001'),
  ('6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-0000000000d1', 'Ahead', now() + interval '2 days', 'other', 'bb000000-0000-0000-0000-000000000001');
\set old '''3a000000-0000-0000-0000-0000000000d2'''
SELECT count(DISTINCT gm.person_id) AS current FROM group_memberships gm LEFT JOIN status_definitions sd ON sd.id = gm.status_id
 WHERE gm.group_id = :g AND gm.ended_at IS NULL AND coalesce(sd.slug, '') NOT IN ('alumni', 'alumni_brother', 'expelled') \gset
SELECT count(DISTINCT gm.person_id) AS everyone FROM group_memberships gm WHERE gm.group_id = :g AND gm.ended_at IS NULL \gset
SELECT t.ok(:everyone > :current, 'the roster has someone who is not a current member');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(get_term_report(:g, :term) -> 'term' ->> 'name' = 'Spring 2027', 'an admin gets the report');
SELECT t.ok(jsonb_array_length(get_term_report(:g, :term) -> 'requirements') >= 1, 'with the term''s requirements');
SELECT t.ok((SELECT bool_and((r ->> 'assigned')::int = (r ->> 'finished')::int + (r ->> 'excused')::int + (r ->> 'unfinished')::int)
             FROM jsonb_array_elements(get_term_report(:g, :term) -> 'requirements') r), 'each requirement''s counts add up');
SELECT t.ok(get_term_report(:g, :term) -> 'officers' -> 0 ->> 'title' = 'Commander', 'the officers of the term');
SELECT t.ok(get_term_report(:g, :term) -> 'awards' -> 0 ->> 'recipient' IS NOT NULL, 'and the year''s awards');
SELECT t.ok((get_term_report(:g, :term) -> 'money' ->> 'spent_cents')::bigint = 0, 'money totals are numbers even with nothing recorded');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(get_term_report(:g, :now) -> 'members') m WHERE m ->> 'status' ILIKE '%alumn%'), 'alumni are not counted among the members');
SELECT t.ok((SELECT coalesce(sum((m ->> 'count')::int), 0) FROM jsonb_array_elements(get_term_report(:g, :now) -> 'members') m) = :current, 'the count is the current members: no alumni, nobody expelled');
SELECT t.ok((SELECT coalesce(sum((e ->> 'events')::int), 0) FROM jsonb_array_elements(get_term_report(:g, :now) -> 'events') e) = 1, 'an event still ahead is not counted as held');
SELECT t.ok((get_term_report(:g, :old) ->> 'members_known')::boolean IS FALSE, 'a term from before the roster was recorded says so');
SELECT t.ok(jsonb_array_length(get_term_report(:g, :old) -> 'members') = 0, 'and counts nobody');
RESET ROLE;
-- A brother who was active during a term and is an alumnus today still counts in that term.
UPDATE membership_status_history SET started_on = CURRENT_DATE - 400 WHERE group_id = :g;
UPDATE terms SET starts_on = CURRENT_DATE - 300, ends_on = CURRENT_DATE - 200 WHERE id = :old;
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE group_id = :g AND person_id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok((SELECT count(*) FROM membership_status_history WHERE group_id = :g AND person_id = 'bb000000-0000-0000-0000-000000000002') = 2, 'a change of status is kept as history');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT coalesce(sum((m ->> 'count')::int), 0) FROM jsonb_array_elements(get_term_report(:g, :old) -> 'members') m) = :current, 'the earlier term still counts him as a member');
SELECT t.ok((SELECT coalesce(sum((m ->> 'count')::int), 0) FROM jsonb_array_elements(get_term_report(:g, :now) -> 'members') m) = :current - 1, 'the running term does not');
SELECT t.ok(t.rows('INSERT INTO membership_status_history (membership_id, group_id, person_id, started_on) SELECT id, group_id, person_id, CURRENT_DATE FROM group_memberships LIMIT 1') = -1, 'nobody writes the history by hand');
SELECT t.ok(get_term_report('6a000000-0000-0000-0000-000000000002', :term) IS NULL, 'not for a group they do not run');
SELECT t.ok(get_term_report(:g, gen_random_uuid()) IS NULL, 'nor for a term that is not the group''s');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(get_term_report(:g, :term) IS NULL, 'a member gets nothing');
SELECT t.ok(NOT can_view_term_report(:g), 'and is told they cannot view it');
RESET ROLE;

-- The presiding officer does, without being an admin.
UPDATE positions SET is_presiding_officer = true WHERE id = '1a000000-0000-0000-0000-000000000001';
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES ('1a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', :g, :term);
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(get_term_report(:g, :term) IS NOT NULL, 'the presiding officer gets the report');

SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_term_report(:g, :term) IS NULL, 'an outsider gets nothing');
RESET ROLE;
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_term_report(:g, :term) IS NOT NULL, 'a platform admin gets the report');
RESET ROLE;
ROLLBACK;
