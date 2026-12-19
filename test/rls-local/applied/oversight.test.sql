-- Phase 18 oversight: each persona sees exactly what its relationship grants,
-- and nobody gains a write path.
-- People (auth id aa…NN): 1 chapter officer, 2 chapter member, 3 chapter
-- alumnus, 4 SNHC admin, 5 SNHC plain member, 6 Alumni Chapter admin,
-- 7 Advisory Group admin (relationship still pending), 8 other-org officer,
-- 9 outsider.
\set chapter '''6a000000-0000-0000-0000-000000000001'''

-- ── SNHC admin: oversees ────────────────────────────────────────────────────
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM groups WHERE id = :chapter) = 1, 'overseer admin sees the chapter');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'overseer admin sees the full chapter roster');
SELECT t.ok((SELECT count(*) FROM persons WHERE id IN (SELECT person_id FROM group_memberships WHERE group_id = :chapter)) = 3, 'overseer admin sees roster names');
SELECT t.ok((SELECT count(*) FROM position_assignments WHERE group_id = :chapter) = 1, 'overseer admin sees current officers');
SELECT t.ok((SELECT count(*) FROM positions WHERE group_id = :chapter) = 1, 'overseer admin sees positions');
SELECT t.ok((SELECT count(*) FROM documents WHERE group_id = :chapter) = 2, 'overseer admin sees contracts and documents');
SELECT t.ok((SELECT count(*) FROM document_packages WHERE group_id = :chapter) = 1, 'overseer admin sees contract packets');
SELECT t.ok((SELECT count(*) FROM terms WHERE group_id = :chapter) = 1, 'overseer admin sees chapter terms');
SELECT t.ok((SELECT count(*) FROM person_sensitive_details) = 0, 'overseer admin sees NO sensitive details');
SELECT t.ok((SELECT count(*) FROM requirement_assignments) = 0, 'requirement progress hidden until switched on');
SELECT t.ok((SELECT count(*) FROM requirements WHERE group_id = :chapter) = 0, 'requirements hidden until switched on');
SELECT t.ok((SELECT count(*) FROM groups WHERE id = '6a000000-0000-0000-0000-000000000009') = 0, 'overseer admin does not see an unrelated chapter');
-- read-only: every write is refused
SELECT t.ok(t.rows($$UPDATE group_memberships SET notes = 'x' WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'overseer cannot edit chapter memberships');
SELECT t.ok(t.rows($$UPDATE persons SET full_name = 'x' WHERE id = 'bb000000-0000-0000-0000-000000000002'$$) <= 0, 'overseer cannot edit chapter people');
SELECT t.ok(t.rows($$DELETE FROM position_assignments WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'overseer cannot remove officers');
SELECT t.ok(t.rows($$UPDATE documents SET title = 'x' WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'overseer cannot edit chapter documents');
SELECT t.ok(t.rows($$UPDATE groups SET name = 'x' WHERE id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'overseer cannot rename the chapter');
SELECT t.ok(t.rows($$INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES ('bb000000-0000-0000-0000-000000000004','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000011','5a000000-0000-0000-0000-000000000001')$$) <= 0, 'overseer cannot add themselves to the chapter');
-- the overseeing group's admin switches requirement progress on
UPDATE group_relationships SET settings = settings || '{"permissions":{"can_view_requirements":true}}'
 WHERE id = '4a000000-0000-0000-0000-000000000002';
SELECT t.ok((SELECT count(*) FROM requirement_assignments) = 3, 'requirement progress visible once the overseer switches it on');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'waived'$$) <= 0, 'overseer cannot change requirement progress');
-- …and can narrow its own view
UPDATE group_relationships SET settings = settings || '{"permissions":{"can_view_documents":false}}'
 WHERE id = '4a000000-0000-0000-0000-000000000002';
SELECT t.ok((SELECT count(*) FROM documents WHERE group_id = :chapter) = 1, 'a switched-off permission hides ordinary documents but not contracts');
ROLLBACK;

-- ── SNHC plain member with no position: nothing ────────────────────────────────
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM groups WHERE id = :chapter) = 0, 'non-admin of the overseeing group does not see the chapter');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'non-admin of the overseeing group sees no roster');
SELECT t.ok((SELECT count(*) FROM documents WHERE group_id = :chapter) = 0, 'non-admin of the overseeing group sees no documents');
SELECT t.ok(t.rows($$UPDATE group_relationships SET settings = '{"permissions":{"can_view_requirements":true}}' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'non-admin cannot change relationship settings');
ROLLBACK;

-- ── SNHC officer who is not an admin (audience setting, 20261218000004) ─────
\set snhc_officer_setup 'INSERT INTO positions (id, group_id, title, slug) VALUES (''1a000000-0000-0000-0000-000000000002'',''6a000000-0000-0000-0000-000000000002'',''Director'',''director''); INSERT INTO position_assignments (id, position_id, person_id, group_id, term_id) VALUES (''9a000000-0000-0000-0000-000000000001'',''1a000000-0000-0000-0000-000000000002'',''bb000000-0000-0000-0000-000000000005'',''6a000000-0000-0000-0000-000000000002'',''3a000000-0000-0000-0000-000000000001'')'
BEGIN;  -- default audience: admins and current officers
:snhc_officer_setup;
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'officer of the overseeing group sees the chapter roster');
SELECT t.ok((SELECT count(*) FROM position_assignments WHERE group_id = :chapter) = 1, 'officer of the overseeing group sees the chapter officers');
SELECT t.ok((SELECT count(*) FROM person_sensitive_details) = 0, 'officer of the overseeing group sees NO sensitive details');
SELECT t.ok(t.rows($$UPDATE group_memberships SET notes = 'x' WHERE group_id = '6a000000-0000-0000-0000-000000000001'$$) <= 0, 'officer of the overseeing group cannot edit chapter memberships');
SELECT t.ok(t.rows($$UPDATE group_relationships SET settings = settings || '{"audience":"officers"}' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'officer of the overseeing group cannot change relationship settings');
ROLLBACK;
BEGIN;  -- narrowed to admins only
:snhc_officer_setup;
UPDATE group_relationships SET settings = settings || '{"audience":"admins"}' WHERE id = '4a000000-0000-0000-0000-000000000002';
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'admins-only audience hides the roster from officers');
SELECT t.ok((SELECT count(*) FROM groups WHERE id = :chapter) = 0, 'admins-only audience hides the chapter from officers');
ROLLBACK;
BEGIN;  -- the admin still sees it when narrowed
UPDATE group_relationships SET settings = settings || '{"audience":"admins"}' WHERE id = '4a000000-0000-0000-0000-000000000002';
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'admins-only audience still shows the roster to admins');
ROLLBACK;
BEGIN;  -- assignment ended today: no longer an officer
:snhc_officer_setup;
UPDATE position_assignments SET term_end = CURRENT_DATE WHERE id = '9a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'an officer whose assignment ended today sees no roster');
ROLLBACK;
BEGIN;  -- outgoing officer inside the handover period
:snhc_officer_setup;
UPDATE position_assignments SET term_end = CURRENT_DATE + 5 WHERE id = '9a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000005');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'an outgoing officer inside the handover period still sees the roster');
ROLLBACK;

-- ── Alumni Chapter admin: supports → officers + alumni only ─────────────────
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000006');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 1, 'supporter sees only alumni-status members');
SELECT t.ok((SELECT count(*) FROM persons WHERE id = 'bb000000-0000-0000-0000-000000000003') = 1, 'supporter sees the alumnus contact row');
SELECT t.ok((SELECT count(*) FROM persons WHERE id = 'bb000000-0000-0000-0000-000000000002') = 0, 'supporter does not see an undergraduate member');
SELECT t.ok((SELECT count(*) FROM position_assignments WHERE group_id = :chapter) = 1, 'supporter sees current officers');
SELECT t.ok((SELECT count(*) FROM persons WHERE id = 'bb000000-0000-0000-0000-000000000001') = 1, 'supporter sees the officer''s name');
SELECT t.ok((SELECT count(*) FROM documents WHERE group_id = :chapter) = 0, 'supporter sees no documents or contracts');
SELECT t.ok((SELECT count(*) FROM document_packages) = 0, 'supporter sees no contract packets');
-- a supporter cannot widen its own access beyond what "supports" allows
UPDATE group_relationships SET settings = settings || '{"permissions":{"can_view_members":true,"can_view_housing":true,"can_view_requirements":true}}'
 WHERE id = '4a000000-0000-0000-0000-000000000003';
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 1, 'overrides cannot exceed the relationship type (roster)');
SELECT t.ok((SELECT count(*) FROM document_packages) = 0, 'overrides cannot exceed the relationship type (housing)');
SELECT t.ok((SELECT count(*) FROM requirement_assignments) = 0, 'overrides cannot exceed the relationship type (requirements)');
ROLLBACK;

-- ── Advisory Group admin: relationship pending → nothing ────────────────────
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000007');
SELECT t.ok((SELECT count(*) FROM groups WHERE id = :chapter) = 0, 'a pending relationship grants nothing');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'a pending relationship shows no roster');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-000000000004'$$) <= 0, 'the proposing side cannot accept its own relationship');
ROLLBACK;

-- ── Relationship writes ─────────────────────────────────────────────────────
BEGIN;  -- plain chapter member
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'plain member cannot delete the oversight link');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'rejected' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'plain member cannot end the oversight link');
SELECT t.ok(t.rows($$INSERT INTO group_relationships (parent_group_id, child_group_id, relationship_type_id) SELECT '6a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000002', id FROM org_relationship_types WHERE slug='oversees'$$) <= 0, 'plain member cannot create a relationship');
ROLLBACK;

BEGIN;  -- chapter officer (admin of the CHILD side)
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'chapter admin cannot delete its overseer''s link');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'rejected' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'chapter admin cannot end oversight');
SELECT t.ok(t.rows($$UPDATE group_relationships SET settings = settings || '{"permissions":{"can_view_members":false}}' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'chapter admin cannot switch off the overseer''s view');
SELECT t.ok(t.rows($$UPDATE group_relationships SET parent_group_id = '6a000000-0000-0000-0000-000000000001' WHERE id = '4a000000-0000-0000-0000-000000000003'$$) <= 0, 'a relationship cannot be re-pointed');
-- the chapter accepts the dormant advisory group's pending link…
UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-000000000004';
SELECT t.ok((SELECT status FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000004') = 'active', 'the other side can accept a pending relationship');
-- …and may later drop a non-oversight link
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000004'$$) = 1, 'chapter admin can remove an advisory (non-oversight) link');
-- the chapter proposing to oversee someone else starts pending
INSERT INTO group_relationships (id, parent_group_id, child_group_id, relationship_type_id, status)
SELECT '4a000000-0000-0000-0000-0000000000aa', '6a000000-0000-0000-0000-000000000001', '6a000000-0000-0000-0000-000000000002', id, 'active'
  FROM org_relationship_types WHERE slug = 'oversees';
RESET ROLE;
SELECT t.ok((SELECT status FROM group_relationships WHERE id = '4a000000-0000-0000-0000-0000000000aa') = 'pending', 'a one-sided relationship is forced to pending even if "active" was sent');
ROLLBACK;

BEGIN;  -- officer of an unrelated organization tries to grant itself oversight
SELECT t.login('aa000000-0000-0000-0000-000000000008');
INSERT INTO group_relationships (id, parent_group_id, child_group_id, relationship_type_id, status)
SELECT '4a000000-0000-0000-0000-0000000000bb', '6a000000-0000-0000-0000-000000000009', '6a000000-0000-0000-0000-000000000001', id, 'active'
  FROM org_relationship_types WHERE slug = 'oversees';
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-0000000000bb'$$) <= 0, 'a stranger cannot activate its own oversight claim');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 0, 'a stranger''s pending claim shows no roster');
ROLLBACK;

-- ── Outsider and member baselines unchanged ─────────────────────────────────
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM group_memberships) = 0, 'outsider still sees no memberships');
SELECT t.ok((SELECT count(*) FROM groups) = 0, 'outsider still sees no groups');
ROLLBACK;
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id = :chapter) = 3, 'chapter member still sees own roster');
SELECT t.ok((SELECT count(*) FROM group_memberships WHERE group_id <> :chapter) = 0, 'chapter member gains no view into the overseeing groups');
ROLLBACK;
