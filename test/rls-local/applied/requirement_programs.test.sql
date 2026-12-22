-- Phase 20.3 "Programs". Program 9a…01 (chapter, Spring 2027) is run by the
-- Service Committee, headed by the Service Chair position. Requirement 8a…01
-- sits in it and names nobody, so it is run by the program's committee.
-- Requirement 8a…02 sits in it too but names the Commander position, which
-- replaces the program's for that one. Person 3 is the chair, person 9 a
-- committee member, person 2 an ordinary member, person 1 the admin.
CREATE OR REPLACE FUNCTION t.setup_programs() RETURNS void LANGUAGE sql AS $$
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
  INSERT INTO terms (id, group_id, definition_id, name, year, starts_on, ends_on, has_elections, has_budget, has_rollover, has_rush, officer_selection, status) VALUES
    ('3a000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','2a000000-0000-0000-0000-000000000001','Spring 2028',2028,'2028-02-01','2028-05-31',false,false,false,false,'elected','upcoming');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair'),
    ('1a000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000002','Other Chair','other-chair');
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
  INSERT INTO requirement_programs (id, group_id, term_id, name, firmness, earns_label) VALUES
    ('9a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Chapter obligations','flexible','Good standing'),
    ('9a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000009','Next term program','strict',NULL),
    ('9a000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000002','3a000000-0000-0000-0000-000000000001','Move-in checklist','strict',NULL);
  INSERT INTO requirement_program_managers (program_id, subgroup_id) VALUES
    ('9a000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001');
  UPDATE requirements SET program_id = '9a000000-0000-0000-0000-000000000001'
    WHERE id IN ('8a000000-0000-0000-0000-000000000001','8a000000-0000-0000-0000-000000000002');
  INSERT INTO requirement_managers (requirement_id, position_id) VALUES
    ('8a000000-0000-0000-0000-000000000002','1a000000-0000-0000-0000-000000000001');
$$;

BEGIN;  -- a committee member of the committee that runs the program
SELECT t.setup_programs();
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'the program''s committee sees progress on a requirement that names nobody');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete', verified_by = 'bb000000-0000-0000-0000-000000000009' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'and can confirm someone done on it');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000002'$$) = 0, 'a requirement that names its own office is not run by the program''s committee');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000003'$$) = 0, 'a requirement outside the program is not run by the program''s committee');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET name = 'x' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'a committee member cannot edit the program');
SELECT t.ok(t.rows($$SELECT requirement_effective_managers()$$) <= 0, 'the internal list of who runs what cannot be read directly');
ROLLBACK;

BEGIN;  -- the chair of the committee that runs the program
SELECT t.setup_programs();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'Dues (edited)' WHERE id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'the program''s chair can edit a requirement in it');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'abroad' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'the program''s chair can excuse someone');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = NULL WHERE id = '8a000000-0000-0000-0000-000000000001'$$) <= 0, 'the chair cannot take a requirement out of its program');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'x' WHERE id = '8a000000-0000-0000-0000-000000000002'$$) <= 0, 'the program''s chair cannot edit a requirement that names its own office');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET firmness = 'strict' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'the chair cannot edit the program');
SELECT t.ok(t.rows($$INSERT INTO requirement_programs (group_id, term_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','New one')$$) <= 0, 'the chair cannot create a program');
SELECT t.ok(t.rows($$DELETE FROM requirement_program_managers$$) <= 0, 'the chair cannot change who runs the program');
SELECT t.ok(t.rows($$SELECT get_requirement_runner_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 2, 'the runner list of a requirement comes from its program');
SELECT t.ok(t.rows($$SELECT get_requirement_chair_person_ids('8a000000-0000-0000-0000-000000000001')$$) = 1, 'so does its chair list');
ROLLBACK;

BEGIN;  -- the holder of the office a requirement names itself
SELECT t.setup_programs();
INSERT INTO positions (id, group_id, title, slug) VALUES ('1a000000-0000-0000-0000-000000000005','6a000000-0000-0000-0000-000000000001','Scholarship Chair','scholarship');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES ('1a000000-0000-0000-0000-000000000005','bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
UPDATE subgroup_members SET left_at = '2000-01-01' WHERE person_id = 'bb000000-0000-0000-0000-000000000009';
DELETE FROM requirement_managers WHERE requirement_id = '8a000000-0000-0000-0000-000000000002';
INSERT INTO requirement_managers (requirement_id, position_id) VALUES ('8a000000-0000-0000-0000-000000000002','1a000000-0000-0000-0000-000000000005');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000002'$$) = 1, 'the office named on the requirement runs it');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_assignments WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 0, 'but not the rest of the program');
ROLLBACK;

BEGIN;  -- an ordinary member
SELECT t.setup_programs();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_programs$$) = 2, 'a member sees their group''s programs and no other group''s');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_program_managers$$) = 1, 'a member sees who runs a program');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET name = 'x'$$) <= 0, 'a member cannot edit a program');
SELECT t.ok(t.rows($$INSERT INTO requirement_program_managers (program_id, position_id) VALUES ('9a000000-0000-0000-0000-000000000001','1a000000-0000-0000-0000-000000000001')$$) <= 0, 'a member cannot put an office in charge of a program');
ROLLBACK;

BEGIN;  -- the chapter admin
SELECT t.setup_programs();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO requirement_programs (group_id, term_id, name, firmness, earns_label, created_by) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','New Member Program','strict','Eligible for initiation','bb000000-0000-0000-0000-000000000001')$$) = 1, 'an admin can create a program');
SELECT t.ok(t.rows($$INSERT INTO requirement_programs (group_id, term_id, name) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','  chapter OBLIGATIONS ')$$) <= 0, 'two active programs in a term cannot share a name');
SELECT t.ok(t.rows($$INSERT INTO requirement_programs (group_id, term_id, name, firmness) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','Odd','rigid')$$) <= 0, 'firmness is flexible or strict only');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET firmness = 'strict', earns_label = 'Standing' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) = 1, 'an admin can edit a program');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET is_active = false WHERE id = '9a000000-0000-0000-0000-000000000001'$$) = 1, 'an admin can archive a program');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'a program cannot be moved to another group');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET term_id = '3a000000-0000-0000-0000-000000000009' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'a program cannot be moved to another term');
SELECT t.ok(t.rows($$DELETE FROM requirement_programs WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'a program cannot be deleted');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = '9a000000-0000-0000-0000-000000000001' WHERE id = '8a000000-0000-0000-0000-000000000003'$$) = 1, 'an admin can put a requirement in a program');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = NULL WHERE id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'an admin can take a requirement out of a program');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = '9a000000-0000-0000-0000-000000000002' WHERE id = '8a000000-0000-0000-0000-000000000003'$$) <= 0, 'a requirement cannot join a program of another term');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = '9a000000-0000-0000-0000-000000000003' WHERE id = '8a000000-0000-0000-0000-000000000003'$$) <= 0, 'a requirement cannot join another group''s program');
SELECT t.ok(t.rows($$INSERT INTO requirement_program_managers (program_id, position_id) VALUES ('9a000000-0000-0000-0000-000000000001','1a000000-0000-0000-0000-000000000001')$$) = 1, 'an admin can put an office in charge of a program');
SELECT t.ok(t.rows($$INSERT INTO requirement_program_managers (program_id, position_id) VALUES ('9a000000-0000-0000-0000-000000000001','1a000000-0000-0000-0000-000000000009')$$) <= 0, 'an admin cannot name another group''s office');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET name = 'x' WHERE id = '9a000000-0000-0000-0000-000000000003'$$) <= 0, 'a chapter admin cannot edit another group''s program');
ROLLBACK;

BEGIN;  -- another organization
SELECT t.setup_programs();
SELECT t.login('aa000000-0000-0000-0000-000000000008');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_programs$$) = 0, 'another organization cannot see our programs');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_program_managers$$) = 0, 'or who runs them');
ROLLBACK;
