-- Phase 20.4 "Status audience + automatic assignment". Chapter 6a…01 has the
-- active term Spring 2027 with three "all active members" requirements
-- (8a…01/02/03) and, from this setup: 8a…a1 for the status Candidate, 8a…a2
-- for the Service Committee, 8a…a3 for the Service Chair position, 8a…a4 for
-- everyone but already past, 8a…a5 archived, 8a…a6 for chosen people, and
-- 8a…b1 for everyone in the UPCOMING term Spring 2028.
-- Person 9 has no membership in the chapter at the start.
CREATE OR REPLACE FUNCTION t.setup_audience() RETURNS void LANGUAGE sql AS $$
  INSERT INTO status_definitions (id, name, slug, group_id) VALUES
    ('5a000000-0000-0000-0000-0000000000c1','Candidate','candidate','6a000000-0000-0000-0000-000000000001');
  INSERT INTO terms (id, group_id, definition_id, name, year, starts_on, ends_on, has_elections, has_budget, has_rollover, has_rush, officer_selection, status) VALUES
    ('3a000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','2a000000-0000-0000-0000-000000000001','Spring 2028',2028,'2028-02-01','2028-05-31',false,false,false,false,'elected','upcoming');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type) VALUES
    ('c0000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Service Committee','service','committee');
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, assign_to, audience_status_ids, audience_subgroup_ids, audience_position_ids, due_at, is_active) VALUES
    ('8a000000-0000-0000-0000-0000000000a1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Interview ten brothers','quota','statuses','{5a000000-0000-0000-0000-0000000000c1}',NULL,NULL,NULL,true),
    ('8a000000-0000-0000-0000-0000000000a2','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Plan the service day','task','subgroups',NULL,'{c0000000-0000-0000-0000-000000000001}',NULL,NULL,true),
    ('8a000000-0000-0000-0000-0000000000a3','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','File the service report','task','positions',NULL,NULL,'{1a000000-0000-0000-0000-000000000002}',NULL,true),
    ('8a000000-0000-0000-0000-0000000000a4','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Opening meeting','attendance','all_active',NULL,NULL,NULL,'2020-01-01',true),
    ('8a000000-0000-0000-0000-0000000000a5','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Archived one','task','all_active',NULL,NULL,NULL,NULL,false),
    ('8a000000-0000-0000-0000-0000000000a6','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Chosen people only','task','custom',NULL,NULL,NULL,NULL,true),
    ('8a000000-0000-0000-0000-0000000000b1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000009','bb000000-0000-0000-0000-000000000001','Next term dues','task','all_active',NULL,NULL,NULL,NULL,true);
$$;
CREATE OR REPLACE FUNCTION t.has_req(p_person int, p_req text) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (
    SELECT 1 FROM requirement_assignments
    WHERE person_id = ('bb000000-0000-0000-0000-0000000000' || lpad(p_person::text, 2, '0'))::uuid
      AND requirement_id = ('8a000000-0000-0000-0000-0000000000' || p_req)::uuid);
$$;
CREATE OR REPLACE FUNCTION t.req_count(p_person int) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM requirement_assignments
  WHERE person_id = ('bb000000-0000-0000-0000-0000000000' || lpad(p_person::text, 2, '0'))::uuid;
$$;

BEGIN;  -- someone joins as a candidate, then becomes an active member
SELECT t.setup_audience();
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-0000000000c1');
SELECT t.ok(t.has_req(9, 'a1'), 'a new candidate gets the candidate requirement by themselves');
SELECT t.ok(t.has_req(9, '01') AND t.has_req(9, '02') AND t.has_req(9, '03'), 'and the ones for all active members');
SELECT t.ok(NOT t.has_req(9, 'a4'), 'but not one whose date has already passed');
SELECT t.ok(NOT t.has_req(9, 'a5'), 'nor an archived one');
SELECT t.ok(NOT t.has_req(9, 'a6'), 'nor one for chosen people');
SELECT t.ok(NOT t.has_req(9, 'b1'), 'nor one of a term that has not started');
SELECT t.ok(NOT t.has_req(9, 'a2') AND NOT t.has_req(9, 'a3'), 'nor ones for a committee or office they are not in');
SELECT t.ok(t.req_count(9) = 4, 'four in all');
SELECT t.ok(NOT t.has_req(2, 'a1'), 'an active member does not get the candidate requirement');
UPDATE requirement_assignments SET progress = 4 WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1';
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.req_count(9) = 4, 'changing status adds nothing twice');
SELECT t.ok((SELECT progress FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1') = 4, 'and never takes away what they had, progress included');
ROLLBACK;

BEGIN;  -- an existing member changes status
SELECT t.setup_audience();
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c1' WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.has_req(2, 'a1'), 'a member moved to the status gets its requirement');
SELECT t.ok(NOT t.has_req(1, 'a1'), 'nobody else does');
ROLLBACK;

BEGIN;  -- committee and office audiences
SELECT t.setup_audience();
INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c0000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002');
SELECT t.ok(t.has_req(2, 'a2'), 'joining a committee gives its requirement');
SELECT t.ok(NOT t.has_req(2, 'a3'), 'but not the office''s');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
  ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
SELECT t.ok(t.has_req(3, 'a3'), 'taking an office gives its requirement');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
  ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000009');
SELECT t.ok(NOT t.has_req(1, 'a3'), 'holding the office in another term does not');
UPDATE subgroup_members SET left_at = CURRENT_DATE WHERE person_id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.has_req(2, 'a2'), 'leaving the committee does not remove it');
ROLLBACK;

BEGIN;  -- people who must not be picked up
SELECT t.setup_audience();
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000003');
SELECT t.ok(t.req_count(9) = 0, 'an expelled member gets nothing');
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id, ended_at) VALUES
  ('bb000000-0000-0000-0000-000000000007','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001','2026-01-01');
SELECT t.ok(t.req_count(7) = 0, 'nor does a membership that has ended');
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000002','7a000000-0000-0000-0000-000000000022','5a000000-0000-0000-0000-000000000001');
SELECT t.ok(t.req_count(9) = 0, 'joining another group gives none of this group''s requirements');
ROLLBACK;

BEGIN;  -- a term starts; earlier terms are left alone
SELECT t.setup_audience();
SELECT t.ok(NOT t.has_req(2, 'b1'), 'before the term starts nobody is added automatically');
UPDATE terms SET status = 'completed' WHERE id = '3a000000-0000-0000-0000-000000000001';
UPDATE terms SET status = 'active' WHERE id = '3a000000-0000-0000-0000-000000000009';
SELECT t.ok(t.has_req(1, 'b1') AND t.has_req(2, 'b1'), 'when a term becomes active its requirements go to everyone they are for');
SELECT t.ok(NOT t.has_req(3, 'b1'), 'an alumni brother is not one of all active members');
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
SELECT t.ok(t.has_req(9, 'b1'), 'someone who joins now gets the new term''s requirement');
SELECT t.ok(t.req_count(9) = 1, 'and nothing from the term that is over');
SELECT t.ok(t.req_count(2) = 4, 'a member keeps a separate record for each term');
ROLLBACK;

BEGIN;  -- the helpers are not callable by members
SELECT t.setup_audience();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT sync_requirement_assignments('6a000000-0000-0000-0000-000000000001')$$) <= 0, 'a member cannot run the hand-out themselves');
SELECT t.ok(t.rows($$SELECT requirement_audience_person_ids('8a000000-0000-0000-0000-000000000001')$$) <= 0, 'or read who a requirement is for');
SELECT t.ok(t.rows($$INSERT INTO requirements (group_id, term_id, created_by, title, kind, assign_to) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002','x','task','statuses')$$) <= 0, 'or create a requirement');
ROLLBACK;

BEGIN;  -- an admin changing a status triggers it under their own login
SELECT t.setup_audience();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c1' WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1'$$) = 1, 'an admin changing someone''s status hands out the requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_programs (group_id, term_id, name, assign_to, audience_status_ids) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','New Member Program','statuses','{5a000000-0000-0000-0000-0000000000c1}')$$) = 1, 'a program can be for a status');
ROLLBACK;
