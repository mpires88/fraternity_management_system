-- Phase 20.2 "Excuses". Requirement 8a…01 is run by the Service Committee,
-- headed by the Service Chair position. Person 3 is the chair, person 9 a
-- plain committee member, person 2 an ordinary assignee (assignment 8b…01),
-- person 1 the chapter admin. The chair also has their own assignment 8b…0a.
-- t.rows() rolls its statement back, so a change that later checks depend on
-- is repeated as a plain statement first.
CREATE OR REPLACE FUNCTION t.setup_excuses() RETURNS void LANGUAGE sql AS $$
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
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
  INSERT INTO requirement_assignments (id, requirement_id, person_id) VALUES
    ('8b000000-0000-0000-0000-00000000000a','8a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000003');
  INSERT INTO requirement_excuse_requests (id, assignment_id, requested_by, reason) VALUES
    ('8d000000-0000-0000-0000-000000000001','8b000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002','Studying abroad this term'),
    ('8d000000-0000-0000-0000-00000000000a','8b000000-0000-0000-0000-00000000000a','bb000000-0000-0000-0000-000000000003','Chair asks for themselves');
$$;

BEGIN;  -- the member who asks
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests$$) = 1, 'a member sees only their own request');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002','Again')$$) <= 0, 'a member cannot have two open requests on one requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002','Away that week')$$) = 1, 'a member can ask to be excused from their own requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000003','bb000000-0000-0000-0000-000000000002',' ')$$) <= 0, 'a request needs a reason');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-00000000000a','bb000000-0000-0000-0000-000000000002','For someone else')$$) <= 0, 'a member cannot ask on someone else''s requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000003','bb000000-0000-0000-0000-000000000003','In another name')$$) <= 0, 'a member cannot ask in someone else''s name');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'a member cannot grant their own request');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET reason = 'Something else' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'a request cannot be rewritten');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'withdrawn' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) = 1, 'a member can take their request back');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'pending' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'an answered or withdrawn request cannot be reopened');
UPDATE requirement_excuse_requests SET status = 'withdrawn' WHERE id = '8d000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002','Asking again')$$) = 1, 'after taking one back the member can ask again');
ROLLBACK;

BEGIN;  -- a pre-decided request cannot be slipped in
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason, status, decided_by) VALUES ('8b000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002','Pre-granted','granted','bb000000-0000-0000-0000-000000000001') RETURNING 1$$) = 1, 'an insert that claims to be granted is accepted only as a plain request');
INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason, status, decided_by) VALUES ('8b000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002','Pre-granted','granted','bb000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests WHERE assignment_id = '8b000000-0000-0000-0000-000000000002' AND status = 'pending' AND decided_by IS NULL$$) = 1, 'it is stored as waiting, with nobody recorded as deciding');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000002' AND status = 'waived'$$) = 0, 'and the requirement is not excused');
ROLLBACK;

BEGIN;  -- a committee member who is not the chair
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests$$) = 0, 'a committee member does not see requests or their reasons');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'a committee member cannot grant a request');
ROLLBACK;

BEGIN;  -- the chair
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests$$) = 2, 'the chair sees requests on the requirement they chair, and their own');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-00000000000a'$$) <= 0, 'the chair cannot grant their own request');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'the chair cannot excuse without a reason');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) = 1, 'the chair can grant a member''s request');
UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001' AND status = 'waived' AND note = 'Studying abroad this term' AND verified_by = 'bb000000-0000-0000-0000-000000000003' AND completed_at IS NOT NULL$$) = 1, 'granting excuses the requirement with the member''s reason and who granted it');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests WHERE id = '8d000000-0000-0000-0000-000000000001' AND decided_by = 'bb000000-0000-0000-0000-000000000003' AND decided_at IS NOT NULL$$) = 1, 'the request records who answered and when');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'declined' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'a granted request cannot be changed afterwards');
ROLLBACK;

BEGIN;  -- the chair declines; someone else cannot be named as the decider
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'declined', decision_note = 'Make it up next month', decided_by = 'bb000000-0000-0000-0000-000000000001' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) = 1, 'the chair can decline with a note');
UPDATE requirement_excuse_requests SET status = 'declined', decision_note = 'Make it up next month', decided_by = 'bb000000-0000-0000-0000-000000000001' WHERE id = '8d000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests WHERE id = '8d000000-0000-0000-0000-000000000001' AND decided_by = 'bb000000-0000-0000-0000-000000000003'$$) = 1, 'the decider is always recorded as the person who acted');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001' AND status = 'pending'$$) = 1, 'declining leaves the requirement open');
ROLLBACK;

BEGIN;  -- finishing the requirement another way closes the open request
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete', verified_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'a committee member can still confirm someone done while a request is open');
UPDATE requirement_assignments SET status = 'complete', verified_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8b000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests WHERE id = '8d000000-0000-0000-0000-000000000001' AND status = 'withdrawn'$$) = 1, 'the open request is closed when the requirement is finished');
SELECT t.ok(t.rows($$INSERT INTO requirement_excuse_requests (assignment_id, requested_by, reason) VALUES ('8b000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002','Too late')$$) <= 0, 'nobody can ask to be excused from a finished requirement');
ROLLBACK;

BEGIN;  -- the chapter admin
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests$$) = 2, 'an admin sees every request in the group');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived' WHERE id = '8b000000-0000-0000-0000-000000000002'$$) <= 0, 'an admin cannot excuse without a reason');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'Medical leave' WHERE id = '8b000000-0000-0000-0000-000000000002'$$) = 1, 'an admin can excuse with a reason');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-00000000000a'$$) = 1, 'an admin can grant the chair''s own request');
SELECT t.ok(t.rows($$DELETE FROM requirement_excuse_requests$$) <= 0, 'requests cannot be deleted');
SELECT t.ok(t.rows($$SELECT get_requirement_chair_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 1, 'the chair list is the head of the committee only');
ROLLBACK;

BEGIN;  -- another organization
SELECT t.setup_excuses();
SELECT t.login('aa000000-0000-0000-0000-000000000008');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_excuse_requests$$) = 0, 'another organization cannot see our requests');
SELECT t.ok(t.rows($$UPDATE requirement_excuse_requests SET status = 'granted' WHERE id = '8d000000-0000-0000-0000-000000000001'$$) <= 0, 'another organization cannot answer our requests');
SELECT t.ok(t.rows($$SELECT get_requirement_chair_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 0, 'another organization gets an empty chair list');
ROLLBACK;
