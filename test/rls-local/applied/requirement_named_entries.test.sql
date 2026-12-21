-- Phase 20.7: entries that name another member, confirmed by them.
-- Chapter 6a…01: person 1 admin, person 2 member, person 3 member (alumnus),
-- person 9 an outsider. From this setup, all published, all held by person 2:
--   8a…c1 "Interview brothers"  target 3, named member confirms, each once  (8b…c1)
--   8a…c2 "Gym visits"          target 2, nobody confirms                   (8b…c2)
--   8a…c3 "Study hours"         target 5, the people who run it confirm     (8b…c3)
-- Person 3 holds Service Chair 1a…02, which runs c1 and c3. Persons 11 and
-- 12 are two more members.
CREATE OR REPLACE FUNCTION t.setup_entries() RETURNS void LANGUAGE sql AS $$
  INSERT INTO auth.users (id, email) VALUES
    ('aa000000-0000-0000-0000-000000000011','p11@test.com'),('aa000000-0000-0000-0000-000000000012','p12@test.com');
  INSERT INTO persons (id, full_name, school_email, auth_user_id) VALUES
    ('bb000000-0000-0000-0000-000000000011','Brother One','p11@test.com','aa000000-0000-0000-0000-000000000011'),
    ('bb000000-0000-0000-0000-000000000012','Brother Two','p12@test.com','aa000000-0000-0000-0000-000000000012');
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000011','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001'),
    ('bb000000-0000-0000-0000-000000000012','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, quota_target, quota_unit, assign_to, entry_confirmation, count_each_person_once, stage, published_at) VALUES
    ('8a000000-0000-0000-0000-0000000000c1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Interview brothers','quota',3,'interviews','custom','named_member',true,'published',now() - interval '9 days'),
    ('8a000000-0000-0000-0000-0000000000c2','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Gym visits','quota',2,'visits','custom','none',false,'published',now() - interval '9 days'),
    ('8a000000-0000-0000-0000-0000000000c3','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Study hours','quota',5,'hours','custom','runners',false,'published',now() - interval '9 days');
  INSERT INTO requirement_managers (requirement_id, position_id) VALUES
    ('8a000000-0000-0000-0000-0000000000c1','1a000000-0000-0000-0000-000000000002'),
    ('8a000000-0000-0000-0000-0000000000c3','1a000000-0000-0000-0000-000000000002');
  INSERT INTO requirement_assignments (id, requirement_id, person_id) VALUES
    ('8b000000-0000-0000-0000-0000000000c1','8a000000-0000-0000-0000-0000000000c1','bb000000-0000-0000-0000-000000000002'),
    ('8b000000-0000-0000-0000-0000000000c2','8a000000-0000-0000-0000-0000000000c2','bb000000-0000-0000-0000-000000000002'),
    ('8b000000-0000-0000-0000-0000000000c3','8a000000-0000-0000-0000-0000000000c3','bb000000-0000-0000-0000-000000000002');
$$;
CREATE OR REPLACE FUNCTION t.asg(p uuid) RETURNS requirement_assignments LANGUAGE sql SECURITY DEFINER AS $$
  SELECT * FROM requirement_assignments WHERE id = p
$$;
CREATE OR REPLACE FUNCTION t.entry(p_assignment uuid, p_with uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM requirement_progress_entries WHERE assignment_id = p_assignment AND with_person_id = p_with
$$;
\set c1 '''8b000000-0000-0000-0000-0000000000c1'''
\set c2 '''8b000000-0000-0000-0000-0000000000c2'''
\set c3 '''8b000000-0000-0000-0000-0000000000c3'''
\set me '''bb000000-0000-0000-0000-000000000002'''

BEGIN;  -- nobody confirms: it counts at once
SELECT t.setup_entries();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES (:c2, 1, :me);
SELECT t.ok((SELECT progress = 1 AND status = 'pending' FROM t.asg(:c2)), 'an entry that needs no confirmation counts at once');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES (:c2, 1, :me);
SELECT t.ok((SELECT progress = 2 AND status = 'complete' AND completed_at IS NOT NULL FROM t.asg(:c2)), 'and reaching the target completes it');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES ('8b000000-0000-0000-0000-0000000000c2', 1, 'bb000000-0000-0000-0000-000000000001')$$) <= 0, 'a member cannot log it as someone else');
ROLLBACK;

BEGIN;  -- the people who run it confirm: as before, now counted by the database
SELECT t.setup_entries();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES (:c3, 5, :me);
SELECT t.ok((SELECT progress = 0 FROM t.asg(:c3)), 'an entry waiting for an officer does not count');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, approved_by) VALUES ('8b000000-0000-0000-0000-0000000000c3', 5, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'and a member cannot approve their own');
SELECT t.ok(t.rows($$UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'not afterwards either');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000003' WHERE assignment_id = :c3;
SELECT t.ok((SELECT progress = 5 AND status = 'complete' FROM t.asg(:c3)), 'when the chair approves it, it counts and completes');
DELETE FROM requirement_progress_entries WHERE assignment_id = :c3;
SELECT t.ok((SELECT progress = 0 AND status = 'complete' FROM t.asg(:c3)), 'removing it lowers the count but does not un-complete');
ROLLBACK;

BEGIN;  -- naming another member
SELECT t.setup_entries();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT jsonb_array_length(get_entry_partner_options(:c1))) = 4, 'a member can name any of the four other members');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'an entry must say who it was with');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'not with themselves');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000009')$$) <= 0, 'not with someone outside the group');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id, approved_by) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000011', 'bb000000-0000-0000-0000-000000000011')$$) <= 0, 'and cannot write the confirmation themselves');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES (:c1, 1, :me, 'bb000000-0000-0000-0000-000000000011');
SELECT t.ok((SELECT progress = 0 FROM t.asg(:c1)), 'a named entry does not count until confirmed');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000011')$$) <= 0, 'each person counts once');
SELECT t.ok((SELECT jsonb_array_length(get_entry_partner_options(:c1))) = 3, 'and drops off the list of who can be named');
SELECT t.ok(t.rows($$SELECT confirm_progress_entry(t.entry('8b000000-0000-0000-0000-0000000000c1', 'bb000000-0000-0000-0000-000000000011'), true)$$) = -1, 'the member cannot confirm their own claim');
SELECT t.ok((SELECT get_entries_awaiting_my_confirmation('6a000000-0000-0000-0000-000000000001')) = '[]'::jsonb, 'nothing is waiting for the member who logged it');
-- someone else
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT t.ok(t.rows($$SELECT confirm_progress_entry(t.entry('8b000000-0000-0000-0000-0000000000c1', 'bb000000-0000-0000-0000-000000000011'), true)$$) = -1, 'another member cannot confirm it');
SELECT t.ok((SELECT get_entry_partner_options(:c1)) = '[]'::jsonb, 'or read who someone else could name');
-- the chair runs it but was not there
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000003' WHERE assignment_id = '8b000000-0000-0000-0000-0000000000c1'$$) <= 0, 'the chair cannot confirm on the named member''s behalf');
SELECT t.ok(t.rows($$UPDATE requirement_progress_entries SET with_person_id = 'bb000000-0000-0000-0000-000000000003' WHERE assignment_id = '8b000000-0000-0000-0000-0000000000c1'$$) <= 0, 'or change who it names');
SELECT t.ok(t.rows($$DELETE FROM requirement_progress_entries WHERE assignment_id = '8b000000-0000-0000-0000-0000000000c1'$$) = 1, 'but can remove a wrong entry');
-- the person named
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT t.ok((SELECT get_entries_awaiting_my_confirmation('6a000000-0000-0000-0000-000000000001') -> 0 ->> 'person_name') = 'Chapter Member', 'the member named sees it waiting, and whose it is');
SELECT t.ok((SELECT get_entries_awaiting_my_confirmation('6a000000-0000-0000-0000-000000000002')) = '[]'::jsonb, 'only in the group it belongs to');
SELECT t.ok((SELECT confirm_progress_entry(t.entry(:c1, 'bb000000-0000-0000-0000-000000000011'), true) ->> 'logged_by') = 'bb000000-0000-0000-0000-000000000002', 'and confirms it');
SELECT t.ok((SELECT progress = 1 FROM t.asg(:c1)), 'now it counts');
SELECT t.ok(t.rows($$SELECT confirm_progress_entry(t.entry('8b000000-0000-0000-0000-0000000000c1', 'bb000000-0000-0000-0000-000000000011'), false)$$) = -1, 'a confirmation is not taken back');
SELECT t.ok((SELECT get_entries_awaiting_my_confirmation('6a000000-0000-0000-0000-000000000001')) = '[]'::jsonb, 'and nothing is left waiting');
-- "that did not happen"
SELECT t.login('aa000000-0000-0000-0000-000000000002');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES (:c1, 1, :me, 'bb000000-0000-0000-0000-000000000012');
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT confirm_progress_entry(t.entry(:c1, 'bb000000-0000-0000-0000-000000000012'), false);
SELECT t.ok(t.entry(:c1, 'bb000000-0000-0000-0000-000000000012') IS NULL, 'declining removes the entry');
SELECT t.ok((SELECT progress = 1 FROM t.asg(:c1)), 'and the count is unchanged');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES ('8b000000-0000-0000-0000-0000000000c1', 1, 'bb000000-0000-0000-0000-000000000002', 'bb000000-0000-0000-0000-000000000012')$$) = 1, 'so that person can be named again');
-- an admin can settle it
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES (:c1, 1, :me, 'bb000000-0000-0000-0000-000000000001');
INSERT INTO requirement_progress_entries (assignment_id, amount, logged_by, with_person_id) VALUES (:c1, 1, :me, 'bb000000-0000-0000-0000-000000000003');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT confirm_progress_entry(t.entry(:c1, 'bb000000-0000-0000-0000-000000000001'), true);
SELECT t.ok((SELECT progress = 2 AND status = 'pending' FROM t.asg(:c1)), 'two confirmed of three');
UPDATE requirement_progress_entries SET approved_by = 'bb000000-0000-0000-0000-000000000001' WHERE id = t.entry(:c1, 'bb000000-0000-0000-0000-000000000003');
SELECT t.ok((SELECT progress = 3 AND status = 'complete' FROM t.asg(:c1)), 'an admin can confirm for someone who cannot; the third completes it');
ROLLBACK;

BEGIN;  -- the rule itself is part of what was published
SELECT t.setup_entries();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET entry_confirmation = 'none' WHERE id = '8a000000-0000-0000-0000-0000000000c1'$$) <= 0, 'who confirms cannot change once published');
SELECT t.ok(t.rows($$UPDATE requirements SET count_each_person_once = false WHERE id = '8a000000-0000-0000-0000-0000000000c1'$$) <= 0, 'nor whether each person counts once');
SELECT t.ok(t.rows($$UPDATE requirements SET entry_confirmation = 'anyone' WHERE id = '8a000000-0000-0000-0000-0000000000c1'$$) <= 0, 'and only the three choices exist');
ROLLBACK;

BEGIN;  -- just published
SELECT t.setup_entries();
UPDATE requirements SET published_at = now() - interval '1 hour' WHERE id = '8a000000-0000-0000-0000-0000000000c1';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET count_each_person_once = false WHERE id = '8a000000-0000-0000-0000-0000000000c1'$$) = 1, 'inside the fix window an admin can still correct it');
ROLLBACK;
