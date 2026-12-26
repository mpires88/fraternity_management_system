-- 20261227000002_group_kinds.sql: the kinds of group a national allows.
-- People (auth id aa…NN): 1 chapter admin, 9 outsider (made a platform
-- admin below). Organization 0a…01 holds the chapter 6a…01.
\set org '''0a000000-0000-0000-0000-000000000001'''
SELECT parent_organization_id AS nat FROM organizations WHERE id = :org \gset
SELECT id AS hc FROM group_kinds WHERE parent_organization_id = :'nat' AND slug = 'housing_corp' \gset
SELECT id AS advises FROM org_relationship_types WHERE slug = 'advises' \gset
SELECT id AS complete FROM subscription_plans WHERE name = 'Complete' \gset
SELECT id AS addon FROM subscription_plans WHERE name = 'Add-on group' \gset

SELECT t.ok((SELECT count(*) FROM group_kinds WHERE parent_organization_id = :'nat') = 3, 'a national starts with three kinds');
SELECT t.ok((SELECT plan_id FROM group_kinds WHERE id = :'hc') = :'addon', 'each starting kind is on the add-on plan');

BEGIN;  -- a national added later gets the same three
INSERT INTO parent_organizations (id, name, org_type, slug) VALUES ('1b000000-0000-0000-0000-0000000000aa', 'New National', 'fraternity', 'new-national');
SELECT t.ok((SELECT count(*) FROM group_kinds WHERE parent_organization_id = '1b000000-0000-0000-0000-0000000000aa') = 3, 'a new national is given the three kinds');
ROLLBACK;

BEGIN;  -- chapter admin
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT count(*) FROM group_kinds) = 0, 'a chapter admin cannot read the kinds');
SELECT t.ok(t.rows(format($$INSERT INTO group_kinds (parent_organization_id, slug, name, relationship_type_id) VALUES (%L, 'mine', 'Mine', %L)$$, :'nat', :'advises')) <= 0, 'a chapter admin cannot add a kind');
SELECT t.ok(t.rows(format($$SELECT provision_group_of_kind('0a000000-0000-0000-0000-000000000001', %L, 'Side Door', 'side-door', true, 'new@example.com', 'New Person')$$, :'hc')) < 0, 'a chapter admin cannot add a group of a kind');
ROLLBACK;

BEGIN;  -- platform admin
INSERT INTO parent_organizations (id, name, org_type, slug) VALUES ('1b000000-0000-0000-0000-0000000000bb', 'Other National', 'fraternity', 'other-national');
SELECT id AS foreign_kind FROM group_kinds WHERE parent_organization_id = '1b000000-0000-0000-0000-0000000000bb' AND slug = 'housing_corp' \gset
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows(format($$INSERT INTO group_kinds (parent_organization_id, slug, name, relationship_type_id) VALUES (%L, 'chapter', 'Chapter', %L)$$, :'nat', :'advises')) < 0, 'a kind cannot be called chapter');
SELECT t.ok(t.rows(format($$INSERT INTO group_kinds (parent_organization_id, slug, name, relationship_type_id) VALUES (%L, 'housing_corp', 'Again', %L)$$, :'nat', :'advises')) < 0, 'a national cannot have two kinds with one short name');
SELECT t.ok(t.rows(format($$INSERT INTO group_kinds (parent_organization_id, slug, name, relationship_type_id, plan_id) VALUES (%L, 'bad_plan', 'Bad', %L, %L)$$, :'nat', :'advises', :'complete')) < 0, 'a kind cannot be put on a chapter plan');
SELECT t.ok(t.rows(format($$UPDATE group_kinds SET slug = 'renamed' WHERE id = %L$$, :'hc')) < 0, 'a kind keeps its short name');
SELECT t.ok(t.rows($$DELETE FROM group_kinds$$) <= 0, 'a kind cannot be deleted, only retired');
INSERT INTO group_kinds (parent_organization_id, slug, name, relationship_type_id, plan_id, features)
  VALUES (:'nat', 'parents_club', 'Parents'' Club', :'advises', :'addon', ARRAY['events']);
SELECT id AS pc FROM group_kinds WHERE slug = 'parents_club' \gset
SELECT t.ok(true, 'a platform admin can add a kind of their own');
SELECT provision_group_of_kind(:org, :'pc', 'Parents Club', 'parents', true, 'parent@example.com', 'Pat Parent') ->> 'group_id' AS newgroup \gset
SELECT t.ok((SELECT group_type FROM groups WHERE id = :'newgroup') = 'parents_club', 'the new group carries the kind''s type');
SELECT t.ok((SELECT (features ->> 'events')::boolean FROM groups WHERE id = :'newgroup'), 'the new group has the kind''s feature on');
SELECT t.ok((SELECT NOT EXISTS (SELECT 1 FROM jsonb_each_text(features) WHERE key <> 'events' AND value = 'true') FROM groups WHERE id = :'newgroup'), 'and nothing else on');
SELECT t.ok((SELECT t2.slug FROM group_relationships r JOIN org_relationship_types t2 ON t2.id = r.relationship_type_id WHERE r.parent_group_id = :'newgroup') = 'advises', 'the link to the chapter comes from the kind');
SELECT t.ok((SELECT plan_name = 'Add-on group' AND status = 'trial' AND flat_price_cents = 5000 AND trial_ends_on IS NULL FROM group_subscriptions WHERE group_id = :'newgroup'), 'the new group is put on the kind''s plan, uncharged');
UPDATE group_kinds SET is_active = false WHERE id = :'pc';
SELECT t.ok(t.rows(format($$SELECT provision_group_of_kind('0a000000-0000-0000-0000-000000000001', %L, 'Second', 'second', true, 'two@example.com', 'Two Person')$$, :'pc')) < 0, 'a retired kind cannot be used');
SELECT t.ok(t.rows(format($$SELECT provision_group_of_kind('0a000000-0000-0000-0000-000000000001', %L, 'Elsewhere', 'elsewhere', true, 'three@example.com', 'Three Person')$$, :'foreign_kind')) < 0, 'another national''s kind cannot be used for this chapter');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'provision_group_of_kind(uuid, uuid, text, text, boolean, text, text)', 'execute'), 'the public key cannot add a group of a kind');
SELECT t.ok(NOT has_function_privilege('authenticated', 'group_kind_for(uuid, text)', 'execute'), 'the kind lookup is internal');
