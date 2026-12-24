-- Phase 26.5: the semester report.
-- Fixture: chapter 6a…01, active term 3a…01, bb…01 admin and Commander,
-- bb…02 member with one requirement ("Dues") assigned.
\set g '''6a000000-0000-0000-0000-000000000001'''
\set term '''3a000000-0000-0000-0000-000000000001'''
BEGIN;
INSERT INTO award_types (id, group_id, name) VALUES ('a7000000-0000-0000-0000-0000000000c1', :g, 'Brother of the Year');
INSERT INTO awards (group_id, award_type_id, person_id, year) VALUES (:g, 'a7000000-0000-0000-0000-0000000000c1', 'bb000000-0000-0000-0000-000000000002', 2027);

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(get_term_report(:g, :term) -> 'term' ->> 'name' = 'Spring 2027', 'an admin gets the report');
SELECT t.ok(jsonb_array_length(get_term_report(:g, :term) -> 'requirements') >= 1, 'with the term''s requirements');
SELECT t.ok((SELECT bool_and((r ->> 'assigned')::int = (r ->> 'finished')::int + (r ->> 'excused')::int + (r ->> 'unfinished')::int)
             FROM jsonb_array_elements(get_term_report(:g, :term) -> 'requirements') r), 'each requirement''s counts add up');
SELECT t.ok(get_term_report(:g, :term) -> 'officers' -> 0 ->> 'title' = 'Commander', 'the officers of the term');
SELECT t.ok(get_term_report(:g, :term) -> 'awards' -> 0 ->> 'recipient' IS NOT NULL, 'and the year''s awards');
SELECT t.ok((get_term_report(:g, :term) -> 'money' ->> 'spent_cents')::bigint = 0, 'money totals are numbers even with nothing recorded');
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
