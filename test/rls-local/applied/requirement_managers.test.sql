-- Phase 20.1 "Run by". Requirement 8a…01 (verified task) is run by the Service
-- Committee; 8a…03 (payment) by the Service Chair position, which also heads
-- the committee. Person 3 holds the chair; person 9 is a plain committee
-- member; person 2 is an ordinary assignee; person 1 is the chapter admin.
CREATE OR REPLACE FUNCTION t.setup_run_by() RETURNS void LANGUAGE sql AS $$
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair'),
    ('1a000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000009','Other Chair','other-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type, head_position_id) VALUES
    ('c0000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Service Committee','service','committee','1a000000-0000-0000-0000-000000000002');
  INSERT INTO subgroup_members (subgroup_id, person_id) VALUES
    ('c0000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000009');
  -- Joining and taking office now hand out requirements by themselves
  -- (Phase 20.4); these tests set up their own assignments instead.
  DELETE FROM requirement_assignments
    WHERE person_id IN ('bb000000-0000-0000-0000-000000000003','bb000000-0000-0000-0000-000000000009');
  INSERT INTO requirement_managers (requirement_id, subgroup_id) VALUES
    ('8a000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001');
  INSERT INTO requirement_managers (requirement_id, position_id) VALUES
    ('8a000000-0000-0000-0000-000000000003','1a000000-0000-0000-0000-000000000002');
  INSERT INTO requirement_assignments (id, requirement_id, person_id) VALUES
    ('8b000000-0000-0000-0000-000000000009','8a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000009');
  INSERT INTO requirement_progress_entries (id, assignment_id, amount, logged_by) VALUES
    ('8c000000-0000-0000-0000-000000000001','8b000000-0000-0000-0000-000000000001',2,'bb000000-0000-0000-0000-000000000002'),
    ('8c000000-0000-0000-0000-000000000009','8b000000-0000-0000-0000-000000000009',2,'bb000000-0000-0000-0000-000000000009');
$$;

BEGIN;  -- a committee member: runs it, is not the chair
SELECT t.setup_run_by();
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'committee member sees another member''s progress on a requirement the committee runs');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE requirement_id = '8a000000-0000-0000-0000-000000000002'$$) = 0, 'committee member sees nothing on a requirement the committee does not run');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete', verified_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'committee member can confirm another member done');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'x' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'committee member cannot excuse someone');
SELECT t.ok(t.rows($$UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8c000000-0000-0000-0000-000000000001'$$) = 1, 'committee member can approve another member''s entry');
SELECT t.ok(t.rows($$DELETE FROM requirement_progress_entries WHERE id = '8c000000-0000-0000-0000-000000000001'$$) = 1, 'committee member can decline another member''s entry');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000009'$$) <= 0, 'committee member cannot confirm their own assignment');
SELECT t.ok(t.rows($$UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8c000000-0000-0000-0000-000000000009'$$) <= 0, 'committee member cannot approve their own entry');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-000000000009', 5, 'bb000000-0000-0000-0000-000000000009', 'bb000000-0000-0000-0000-000000000009')$$) <= 0, 'committee member cannot log pre-approved progress for themselves');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'x' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'committee member cannot edit the requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-000000000003', 10000, 'bb000000-0000-0000-0000-000000000009', 'bb000000-0000-0000-0000-000000000009')$$) <= 0, 'committee member cannot record a payment on a requirement they do not run');
SELECT t.ok(t.rows($$INSERT INTO requirement_managers (requirement_id, subgroup_id) VALUES ('8a000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001')$$) <= 0, 'committee member cannot put the committee in charge of another requirement');
SELECT t.ok(t.rows($$DELETE FROM requirement_managers WHERE requirement_id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'committee member cannot change who runs it');
ROLLBACK;

BEGIN;  -- the chair: holds the position that heads the committee
SELECT t.setup_run_by();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'abroad' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'chair can excuse someone');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'Dues (edited)' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'chair can edit a requirement run by their committee');
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'chair cannot archive');
SELECT t.ok(t.rows($$UPDATE requirements SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'chair cannot move a requirement to another group');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'x' WHERE id = '8a000000-0000-0000-0000-000000000002'$$) <= 0, 'chair cannot edit a requirement they do not run');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-000000000003', 10000, 'bb000000-0000-0000-0000-000000000003', 'bb000000-0000-0000-0000-000000000003')$$) = 1, 'position holder can record a payment on a requirement the position runs');
SELECT t.ok(t.rows($$INSERT INTO requirements (group_id, term_id, created_by, title, kind) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000003','New','task')$$) <= 0, 'chair cannot create a requirement');
SELECT t.ok(t.rows($$SELECT get_requirement_runner_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 2, 'the runner list is the committee members plus the chair');
ROLLBACK;

BEGIN;  -- the chair after leaving office
SELECT t.setup_run_by();
UPDATE position_assignments SET term_end = '2000-01-01' WHERE position_id = '1a000000-0000-0000-0000-000000000002';
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'x' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'a past chair cannot edit');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 0, 'a past chair no longer sees progress');
ROLLBACK;

BEGIN;  -- a committee member after leaving the committee
SELECT t.setup_run_by();
UPDATE subgroup_members SET left_at = '2000-01-01' WHERE person_id = 'bb000000-0000-0000-0000-000000000009';
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 0, 'a past committee member no longer sees progress');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'a past committee member cannot act');
ROLLBACK;

BEGIN;  -- an ordinary member
SELECT t.setup_run_by();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_managers$$) = 2, 'a member can see who runs each requirement');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000009'$$) = 0, 'a member still cannot see someone else''s progress');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'submitted' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'a member can still submit their own');
ROLLBACK;

BEGIN;  -- the chapter admin chooses who runs what
SELECT t.setup_run_by();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO requirement_managers (requirement_id, position_id) VALUES ('8a000000-0000-0000-0000-000000000002', '1a000000-0000-0000-0000-000000000002')$$) = 1, 'admin can name a position to run a requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_managers (requirement_id, position_id) VALUES ('8a000000-0000-0000-0000-000000000002', '1a000000-0000-0000-0000-000000000009')$$) <= 0, 'admin cannot name another group''s position');
SELECT t.ok(t.rows($$DELETE FROM requirement_managers WHERE requirement_id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'admin can remove who runs it');
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'admin can still archive');
SELECT t.ok(t.rows($$UPDATE requirements SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'nobody can move a requirement to another group');
ROLLBACK;

BEGIN;  -- another organization
SELECT t.setup_run_by();
SELECT t.login('aa000000-0000-0000-0000-000000000008');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_managers$$) = 0, 'another organization cannot see who runs our requirements');
SELECT t.ok(t.rows($$SELECT get_requirement_runner_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 0, 'another organization gets an empty runner list');
ROLLBACK;
