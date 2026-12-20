-- relationships_platform_admin_only.sql: who is related to whom is decided by
-- platform admins only; the overseeing group still configures its own link.
-- People (auth id aa…NN): 1 chapter officer (admin), 4 SNHC admin, 7 Advisory
-- Group admin (relationship pending), 8 other-org officer, 9 outsider.
-- Relationships 4a…02 SNHC oversees (active), …03 alumni supports (active),
-- …04 advisory advises (pending).
\set new_link 'INSERT INTO group_relationships (parent_group_id, child_group_id, relationship_type_id) SELECT ''6a000000-0000-0000-0000-000000000002'',''6a000000-0000-0000-0000-000000000001'', id FROM org_relationship_types WHERE slug = ''advises'''

BEGIN;  -- chapter admin (child side): nothing structural
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-000000000004'$$) <= 0, 'chapter admin cannot accept a pending relationship');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000004'$$) <= 0, 'chapter admin cannot remove an advisory link');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000003'$$) <= 0, 'chapter admin cannot remove a supporting link');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'rejected' WHERE id = '4a000000-0000-0000-0000-000000000003'$$) <= 0, 'chapter admin cannot end a supporting link');
SELECT t.ok(t.rows(:'new_link') <= 0, 'chapter admin cannot create a relationship');
ROLLBACK;

BEGIN;  -- overseeing group's admin (parent side): settings yes, structure no
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$UPDATE group_relationships SET settings = settings || '{"audience":"admins"}' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) = 1, 'overseer admin can still change its relationship settings');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'rejected' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'overseer admin cannot end its own oversight');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'overseer admin cannot delete its own oversight link');
SELECT t.ok(t.rows(:'new_link') <= 0, 'overseer admin cannot create a second relationship');
SELECT t.ok(t.rows($$UPDATE group_relationships SET child_group_id = '6a000000-0000-0000-0000-000000000009' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) <= 0, 'overseer admin cannot re-point its link');
ROLLBACK;

BEGIN;  -- the pending advisory group's admin cannot activate itself
SELECT t.login('aa000000-0000-0000-0000-000000000007');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-000000000004'$$) <= 0, 'a pending group cannot activate its own relationship');
ROLLBACK;

BEGIN;  -- a stranger cannot claim oversight, not even as a pending row
SELECT t.login('aa000000-0000-0000-0000-000000000008');
SELECT t.ok(t.rows($$INSERT INTO group_relationships (parent_group_id, child_group_id, relationship_type_id, status) SELECT '6a000000-0000-0000-0000-000000000009','6a000000-0000-0000-0000-000000000001', id, 'active' FROM org_relationship_types WHERE slug = 'oversees'$$) <= 0, 'a stranger cannot create an oversight claim');
ROLLBACK;

BEGIN;  -- a platform admin can do all of it
INSERT INTO platform_admins (id, email) VALUES ('aa000000-0000-0000-0000-000000000009', 'p9@test.com');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'active' WHERE id = '4a000000-0000-0000-0000-000000000004'$$) = 1, 'platform admin can activate a relationship');
SELECT t.ok(t.rows($$UPDATE group_relationships SET status = 'rejected' WHERE id = '4a000000-0000-0000-0000-000000000002'$$) = 1, 'platform admin can end oversight');
SELECT t.ok(t.rows($$DELETE FROM group_relationships WHERE id = '4a000000-0000-0000-0000-000000000003'$$) = 1, 'platform admin can remove a relationship');
SELECT t.ok(t.rows(:'new_link') = 1, 'platform admin can create a relationship');
ROLLBACK;
