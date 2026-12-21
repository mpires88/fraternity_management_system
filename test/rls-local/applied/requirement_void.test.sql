-- Phase 20.4b "void on leaving + candidates count as active". Chapter 6a…01,
-- active term Spring 2027, three "all active members" requirements
-- (8a…01/02/03, person 2 has all three). From this setup: status Candidate,
-- 8a…a1 for the status Candidate, 8a…a2 for the Service Committee, 8a…a3 for
-- the Service Chair position. Person 9 joins as a candidate.
CREATE OR REPLACE FUNCTION t.setup_void() RETURNS void LANGUAGE sql AS $$
  INSERT INTO status_definitions (id, name, slug, group_id) VALUES
    ('5a000000-0000-0000-0000-0000000000c1','Candidate','candidate','6a000000-0000-0000-0000-000000000001'),
    ('5a000000-0000-0000-0000-0000000000c2','Withdrawn','withdrawn','6a000000-0000-0000-0000-000000000001');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type) VALUES
    ('c0000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Service Committee','service','committee');
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, assign_to, audience_status_ids, audience_subgroup_ids, audience_position_ids) VALUES
    ('8a000000-0000-0000-0000-0000000000a1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Interview ten brothers','quota','statuses','{5a000000-0000-0000-0000-0000000000c1}',NULL,NULL),
    ('8a000000-0000-0000-0000-0000000000a2','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Plan the service day','task','subgroups',NULL,'{c0000000-0000-0000-0000-000000000001}',NULL),
    ('8a000000-0000-0000-0000-0000000000a3','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','File the service report','task','positions',NULL,NULL,'{1a000000-0000-0000-0000-000000000002}');
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-0000000000c1');
$$;
CREATE OR REPLACE FUNCTION t.req_count(p_person int) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM requirement_assignments
  WHERE person_id = ('bb000000-0000-0000-0000-0000000000' || lpad(p_person::text, 2, '0'))::uuid;
$$;
CREATE OR REPLACE FUNCTION t.void_count(p_person int) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM requirement_assignments
  WHERE voided_at IS NOT NULL
    AND person_id = ('bb000000-0000-0000-0000-0000000000' || lpad(p_person::text, 2, '0'))::uuid;
$$;
CREATE OR REPLACE FUNCTION t.is_void(p_person int, p_req text) RETURNS boolean LANGUAGE sql AS $$
  SELECT voided_at IS NOT NULL FROM requirement_assignments
  WHERE person_id = ('bb000000-0000-0000-0000-0000000000' || lpad(p_person::text, 2, '0'))::uuid
    AND requirement_id = ('8a000000-0000-0000-0000-0000000000' || p_req)::uuid;
$$;

BEGIN;  -- a candidate drops out mid-term
SELECT t.setup_void();
SELECT t.ok(t.req_count(9) = 4 AND t.void_count(9) = 0, 'a candidate starts with the candidate requirement and the three for everyone, none void');
UPDATE requirement_assignments SET progress = 4 WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1';
UPDATE requirement_assignments SET status = 'complete' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-000000000002';
INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason)
  SELECT id, person_id, 'Cannot make it' FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-000000000003';
UPDATE group_memberships SET ended_at = CURRENT_DATE WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.req_count(9) = 4, 'when their membership ends nothing is deleted');
SELECT t.ok(t.void_count(9) = 3, 'the three unfinished items become void');
SELECT t.ok(NOT t.is_void(9, '02'), 'the finished one is left alone');
SELECT t.ok((SELECT progress = 4 AND status = 'pending' FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1'), 'a void item keeps its progress and status');
SELECT t.ok((SELECT count(*) FROM requirement_excuse_requests WHERE requested_by = 'bb000000-0000-0000-0000-000000000009' AND status = 'pending') = 0, 'a waiting excuse request on it is closed');
SELECT t.ok(t.void_count(2) = 0, 'nobody else is affected');
UPDATE group_memberships SET ended_at = NULL WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(9) = 0, 'coming back makes them count again');
ROLLBACK;

BEGIN;  -- other ways out of an audience
SELECT t.setup_void();
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c2' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.is_void(9, 'a1'), 'leaving the status voids the unfinished status requirement');
SELECT t.ok(NOT t.is_void(9, '01'), 'but not one they are still in the audience of');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000003' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(9) = 4, 'being expelled voids everything unfinished');
INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c0000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002');
UPDATE subgroup_members SET left_at = CURRENT_DATE WHERE person_id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.is_void(2, 'a2'), 'leaving a committee voids its unfinished requirement');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
  ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
SELECT t.ok(NOT t.is_void(2, 'a3'), 'an office holder has the office''s requirement');
DELETE FROM position_assignments WHERE position_id = '1a000000-0000-0000-0000-000000000002';
SELECT t.ok(t.is_void(2, 'a3'), 'losing the office voids it');
ROLLBACK;

BEGIN;  -- the chapter setting: do candidates count as active members?
SELECT t.setup_void();
UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'), '{general}', '{"candidates_count_as_active": false}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.is_void(9, '01') AND t.is_void(9, '02') AND t.is_void(9, '03'), 'turning it off voids a candidate''s unfinished all-member requirements');
SELECT t.ok(NOT t.is_void(9, 'a1'), 'their candidate requirement still counts');
SELECT t.ok(t.void_count(2) = 0, 'active members are not affected');
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000007','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-0000000000c1');
SELECT t.ok(t.req_count(7) = 1, 'with it off a new candidate gets only the candidate requirement');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000001' WHERE person_id = 'bb000000-0000-0000-0000-000000000007' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.req_count(7) = 4 AND t.is_void(7, 'a1'), 'on becoming active they get the all-member ones, and the unfinished candidate one is void');
UPDATE groups SET settings = jsonb_set(settings, '{general}', '{"candidates_count_as_active": true}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(9) = 0, 'turning it back on makes a candidate''s items count again');
ROLLBACK;

BEGIN;  -- nobody sets void by hand, except an admin
SELECT t.setup_void();
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c2' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET voided_at = NULL WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id = '8a000000-0000-0000-0000-0000000000a1'$$) <= 0, 'a member cannot un-void their own item');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET voided_at = now() WHERE id = '8b000000-0000-0000-0000-000000000002'$$) <= 0, 'or void one to make it go away');
ROLLBACK;

BEGIN;  -- an admin changing a status under their own login
SELECT t.setup_void();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c2' WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND voided_at IS NOT NULL$$) = 1, 'an admin moving a candidate out of the status voids the candidate requirement');
ROLLBACK;

BEGIN;  -- away and alumni are not "all active members"
SELECT t.setup_void();
INSERT INTO status_definitions (id, name, slug, group_id) VALUES
  ('5a000000-0000-0000-0000-0000000000c3','Away','away','6a000000-0000-0000-0000-000000000001'),
  ('5a000000-0000-0000-0000-0000000000c4','Probation','probation','6a000000-0000-0000-0000-000000000001');
UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000002';
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c3' WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(2) = 2, 'going away voids the unfinished all-member items');
SELECT t.ok(NOT t.is_void(2, '02'), 'and leaves the finished one');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-0000000000c4' WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(2) = 0, 'a status the chapter added itself counts as active');
UPDATE group_memberships SET status_id = '5a000000-0000-0000-0000-000000000002' WHERE person_id = 'bb000000-0000-0000-0000-000000000002' AND group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(t.void_count(2) = 2, 'becoming an alumni brother voids them');
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000007','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-0000000000c3');
SELECT t.ok(t.req_count(7) = 0, 'someone who joins as away gets nothing');
ROLLBACK;
