-- Requirement progress hardening + admin profile edits.
-- 8b…01 = verified task, 8b…02 = self-serve task, 8b…03 = payment; all assigned to person 2.
BEGIN;  -- the assignee (plain member)
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'member cannot complete a requirement that needs verification');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'submitted' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'member can submit it for verification');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'submitted', verified_by = 'bb000000-0000-0000-0000-000000000002' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'member cannot verify themselves');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'member cannot waive their own requirement');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000002'$$) = 1, 'member can complete a self-serve task');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE id = '8b000000-0000-0000-0000-000000000003'$$) <= 0, 'member cannot mark their own dues paid');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET progress = 10000 WHERE id = '8b000000-0000-0000-0000-000000000003'$$) <= 0, 'member cannot set their own progress');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES ('8b000000-0000-0000-0000-000000000003', 10000, 'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'member cannot record their own payment');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-000000000001', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'member cannot log pre-approved progress');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES ('8b000000-0000-0000-0000-000000000001', 1, 'bb000000-0000-0000-0000-000000000002')$$) = 1, 'member can log progress for an officer to approve');
SELECT t.ok(t.rows($$UPDATE persons SET full_name = 'x' WHERE id = 'bb000000-0000-0000-0000-000000000001'$$) <= 0, 'member cannot edit another member''s profile');
SELECT t.ok(t.rows($$UPDATE persons SET nickname = 'x' WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'member can still edit their own profile');
SELECT t.ok(t.rows($$UPDATE persons SET auth_user_id = 'aa000000-0000-0000-0000-000000000001' WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'nobody can re-point their login link');
ROLLBACK;

BEGIN;  -- chapter officer
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete', verified_by = 'bb000000-0000-0000-0000-000000000001' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'officer can verify a requirement');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'abroad' WHERE id = '8b000000-0000-0000-0000-000000000003'$$) = 1, 'officer can waive a requirement');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-000000000003', 10000, 'bb000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001')$$) = 1, 'officer can record a payment');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET person_id = 'bb000000-0000-0000-0000-000000000003' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) <= 0, 'an assignment cannot be moved to another person');
SELECT t.ok(t.rows($$UPDATE persons SET full_name = 'Edited' WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) = 1, 'officer can edit a member''s profile');
SELECT t.ok(t.rows($$UPDATE persons SET full_name = 'x' WHERE id = 'bb000000-0000-0000-0000-000000000004'$$) <= 0, 'officer cannot edit someone outside their group');
SELECT t.ok(t.rows($$UPDATE persons SET auth_user_id = NULL WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'officer cannot unlink a member''s login');
ROLLBACK;

BEGIN;  -- overseer admin gains no edit rights over chapter people
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$UPDATE persons SET full_name = 'x' WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'overseer still cannot edit chapter members'' profiles');
ROLLBACK;
