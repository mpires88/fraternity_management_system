-- Isolation that must hold on the schema as it is today.
\set chapter '''6a000000-0000-0000-0000-000000000001'''
BEGIN;  -- outsider: signed in, no membership
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM group_memberships) = 0, 'outsider sees no memberships');
SELECT t.ok((SELECT count(*) FROM groups) = 0, 'outsider sees no groups');
SELECT t.ok((SELECT count(*) FROM persons) = 1, 'outsider sees only their own person row');
SELECT t.ok((SELECT count(*) FROM documents) = 0, 'outsider sees no documents');
SELECT t.ok((SELECT count(*) FROM person_sensitive_details) = 0, 'outsider sees no sensitive details');
ROLLBACK;
BEGIN;  -- officer of another organization
SELECT t.login('aa000000-0000-0000-0000-000000000008');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'another organization sees none of this chapter''s roster');
SELECT t.ok((SELECT count(*) FROM requirement_assignments) = 0, 'another organization sees no requirement progress');
SELECT t.ok(t.rows($$UPDATE group_memberships SET notes = 'x' WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'another organization cannot edit this chapter''s memberships');
ROLLBACK;
BEGIN;  -- plain chapter member
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'member sees own roster');
SELECT t.ok((SELECT count(*) FROM person_sensitive_details) = 1, 'member sees only their own sensitive details');
SELECT t.ok(t.rows($$UPDATE positions SET title = 'x'$$) <= 0, 'member cannot edit positions');
SELECT t.ok(t.rows($$DELETE FROM documents$$) <= 0, 'member cannot delete documents');
ROLLBACK;
BEGIN;  -- housing corp admin today: no view into the chapter (Phase 18 changes this)
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'today: overseeing group has no roster view');
ROLLBACK;
