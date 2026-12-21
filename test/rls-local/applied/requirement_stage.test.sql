-- Phase 20.5a "draft -> published -> locked". Chapter 6a…01, active term
-- Spring 2027. Fixture requirements 8a…01/02/03 are published (yesterday for
-- these tests). From this setup: draft 8a…d1 (quota, target 10, due
-- 2027-04-01, everyone), a strict program 9a…01 holding published 8a…s1
-- (target 5, due 2027-04-01) and draft 8a…s2, and the Service Chair
-- position (person 3) who chairs draft 8a…d1 and published 8a…02.
CREATE OR REPLACE FUNCTION t.setup_stage() RETURNS void LANGUAGE sql AS $$
  UPDATE requirements SET published_at = now() - interval '3 days';
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Service Chair','service-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  INSERT INTO requirement_programs (id, group_id, term_id, name, firmness) VALUES
    ('9a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','New Member Program','strict');
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, quota_target, due_at, stage, published_at, program_id) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Service hours','quota',10,'2027-04-01','draft',NULL,NULL),
    ('8a000000-0000-0000-0000-0000000000e1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Study hours','quota',10,'2027-04-01','published',now() - interval '3 days',NULL),
    ('8a000000-0000-0000-0000-0000000000f1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Interviews','quota',5,'2027-04-01','published',now() - interval '3 days','9a000000-0000-0000-0000-000000000001'),
    ('8a000000-0000-0000-0000-0000000000f2','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Extra interviews','quota',5,'2027-04-01','draft',NULL,'9a000000-0000-0000-0000-000000000001');
  INSERT INTO requirement_managers (requirement_id, position_id) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','1a000000-0000-0000-0000-000000000002'),
    ('8a000000-0000-0000-0000-0000000000e1','1a000000-0000-0000-0000-000000000002');
$$;

BEGIN;  -- a member: drafts are invisible
SELECT t.setup_stage();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 0, 'a member does not see a draft');
SELECT t.ok(t.rows($$SELECT 1 FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'but sees a published one');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'and cannot publish');
ROLLBACK;

BEGIN;  -- the chair: sees and edits the draft, cannot publish
SELECT t.setup_stage();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT 1 FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 1, 'the chair sees a draft they run');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 20, due_at = '2027-03-01' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 1, 'and can change anything about it while it is a draft');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published', late_reason = 'because' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'but cannot publish it');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 8, due_at = '2027-05-01' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'the chair can make a published one easier');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 12 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'but not harder');
ROLLBACK;

BEGIN;  -- an admin publishing
SELECT t.setup_stage();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'a late addition without a reason is refused');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published', late_reason = 'National added a service rule' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'and with a reason too: since 20.5b it needs an approved proposal');
-- What an approved proposal does (see requirement_stage_proposals.test.sql).
SELECT set_config('app.approved_change', '1', true);
UPDATE requirements SET stage = 'published', late_reason = 'National added a service rule' WHERE id = '8a000000-0000-0000-0000-0000000000d1';
SELECT set_config('app.approved_change', '', true);
SELECT t.ok((SELECT published_at IS NOT NULL AND published_by = 'bb000000-0000-0000-0000-000000000001' FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d1'), 'who published it and when is recorded');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'draft' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'it cannot go back to a draft');
SELECT t.ok(t.rows($$UPDATE requirements SET published_at = now() - interval '9 days' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'the publishing record cannot be rewritten');
SELECT t.ok(t.rows($$UPDATE requirements SET late_reason = 'x y z' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) <= 0, 'nor the reason');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published', late_reason = 'Forgot this one' WHERE id = '8a000000-0000-0000-0000-0000000000f2'$$) <= 0, 'a strict program that was published earlier takes no new requirement');
ROLLBACK;

BEGIN;  -- the first publication of a term needs no reason
SELECT t.setup_stage();
UPDATE requirements SET stage = 'draft', published_at = NULL WHERE id <> '8a000000-0000-0000-0000-0000000000d1';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published' WHERE term_id = '3a000000-0000-0000-0000-000000000001'$$) = 7, 'everything can be published together without a reason, a strict program included');
ROLLBACK;

BEGIN;  -- an admin and the lock
SELECT t.setup_stage();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'Study hours (library)', description = 'New wording' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'wording of a published requirement can change');
SELECT t.ok(t.rows($$UPDATE requirements SET due_at = '2027-04-15' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'a later due date is allowed');
SELECT t.ok(t.rows($$UPDATE requirements SET due_at = NULL WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'so is removing the due date');
SELECT t.ok(t.rows($$UPDATE requirements SET due_at = '2027-03-15' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'an earlier due date is refused, even for an admin');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 6 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'a lower target is allowed');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 11 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'a higher target is refused');
SELECT t.ok(t.rows($$UPDATE requirements SET amount_cents = 20000 WHERE id = '8a000000-0000-0000-0000-000000000003'$$) <= 0, 'a higher amount is refused');
SELECT t.ok(t.rows($$UPDATE requirements SET amount_cents = 5000 WHERE id = '8a000000-0000-0000-0000-000000000003'$$) = 1, 'a lower amount is allowed');
SELECT t.ok(t.rows($$UPDATE requirements SET requires_verification = true WHERE id = '8a000000-0000-0000-0000-000000000002'$$) <= 0, 'switching officer confirmation on is refused');
SELECT t.ok(t.rows($$UPDATE requirements SET requires_verification = false WHERE id = '8a000000-0000-0000-0000-000000000001'$$) = 1, 'switching it off is allowed');
SELECT t.ok(t.rows($$UPDATE requirements SET assign_to = 'statuses', audience_status_ids = '{5a000000-0000-0000-0000-000000000001}' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'who it is for cannot change');
SELECT t.ok(t.rows($$UPDATE requirements SET kind = 'task' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'nor its kind');
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'it can be archived');
UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-0000000000e1';
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = true WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'but not brought back');
ROLLBACK;

BEGIN;  -- a strict program after publishing
SELECT t.setup_stage();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET title = 'Interview brothers' WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) = 1, 'wording can change in a strict program');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 3 WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) <= 0, 'not even an easier target');
SELECT t.ok(t.rows($$UPDATE requirements SET due_at = '2027-05-01' WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) <= 0, 'or a later date');
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) <= 0, 'and it cannot be archived');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = NULL WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) <= 0, 'or taken out of the program');
SELECT t.ok(t.rows($$UPDATE requirements SET program_id = '9a000000-0000-0000-0000-000000000001' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'and a published requirement cannot be moved in');
SELECT t.ok(t.rows($$UPDATE requirement_programs SET firmness = 'flexible' WHERE id = '9a000000-0000-0000-0000-000000000001'$$) <= 0, 'the program cannot be made flexible to get around it');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 9 WHERE id = '8a000000-0000-0000-0000-0000000000f2'$$) = 1, 'its draft is still freely editable');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived', note = 'abroad' WHERE id = '8b000000-0000-0000-0000-000000000001'$$) = 1, 'excusing a person still works');
ROLLBACK;

BEGIN;  -- drafts are not handed out
SELECT t.setup_stage();
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
  ('bb000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009' AND requirement_id IN ('8a000000-0000-0000-0000-0000000000d1','8a000000-0000-0000-0000-0000000000f2')) = 0, 'someone who joins is not given drafts');
SELECT t.ok((SELECT count(*) FROM requirement_assignments WHERE person_id = 'bb000000-0000-0000-0000-000000000009') = 5, 'only the published ones');
ROLLBACK;

BEGIN;  -- the overseeing group
SELECT t.setup_stage();
UPDATE group_relationships SET settings = jsonb_set(coalesce(settings, '{}'), '{permissions}', '{"can_view_requirements": true}') WHERE child_group_id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$SELECT 1 FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 0, 'an overseer never sees a draft');
ROLLBACK;

BEGIN;  -- the fix window: 48 hours after publishing
SELECT t.setup_stage();
UPDATE requirements SET published_at = now() - interval '1 hour' WHERE id IN ('8a000000-0000-0000-0000-0000000000e1','8a000000-0000-0000-0000-0000000000f1');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 12, due_at = '2027-03-15', requires_verification = true WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'an admin can make a just-published requirement harder');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 3, due_at = '2027-05-01' WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) = 1, 'and correct one in a strict program');
SELECT t.ok(t.rows($$UPDATE requirements SET is_active = false WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) = 1, 'or archive it');
SELECT t.ok(t.rows($$UPDATE requirements SET assign_to = 'statuses', audience_status_ids = '{5a000000-0000-0000-0000-000000000001}' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'but who it is for is fixed from the moment it is published');
SELECT t.ok(t.rows($$UPDATE requirements SET kind = 'task' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'and so is its kind');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'draft' WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'and it does not go back to a draft');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 11 WHERE id = '8a000000-0000-0000-0000-000000000001' OR id = '8a000000-0000-0000-0000-000000000003'$$) <= 0, 'one published three days ago is past the window');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 12 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'the chair cannot make it harder, window or not');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 9 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) = 1, 'only easier, as always');
ROLLBACK;

BEGIN;  -- within the window more can be published without a reason
SELECT t.setup_stage();
UPDATE requirements SET published_at = now() - interval '1 hour' WHERE stage = 'published';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published' WHERE id IN ('8a000000-0000-0000-0000-0000000000d1','8a000000-0000-0000-0000-0000000000f2')$$) = 2, 'a forgotten requirement can still be published, into a strict program too');
ROLLBACK;

BEGIN;  -- the fix window is the group's own setting
SELECT t.setup_stage();
UPDATE requirements SET published_at = now() - interval '1 hour' WHERE id = '8a000000-0000-0000-0000-0000000000e1';
SELECT t.ok(requirement_fix_window('6a000000-0000-0000-0000-000000000001') = interval '48 hours', 'the window is 48 hours until the group says otherwise');
UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}', '{"requirement_fix_hours": 0}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 12 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'set to 0, a requirement is locked the moment it is published');
RESET ROLE;
UPDATE groups SET settings = jsonb_set(settings, '{general}', '{"requirement_fix_hours": 168}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET due_at = due_at - interval '1 day' WHERE id = '8a000000-0000-0000-0000-0000000000f1'$$) = 1, 'set to a week, one published three days ago can still be corrected');
SELECT t.ok(t.rows($$UPDATE requirements SET stage = 'published' WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 1, 'and more can be published without a reason');
RESET ROLE;
UPDATE groups SET settings = jsonb_set(settings, '{general}', '{"requirement_fix_hours": "soon"}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(requirement_fix_window('6a000000-0000-0000-0000-000000000001') = interval '48 hours', 'a value that is not a sane number falls back to 48 hours');
UPDATE groups SET settings = jsonb_set(settings, '{general}', '{"requirement_fix_hours": 500}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.ok(requirement_fix_window('6a000000-0000-0000-0000-000000000001') = interval '48 hours', 'and so does one longer than a week');
ROLLBACK;
