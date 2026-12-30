-- 20261229000001_national_and_school_codes.sql
-- Fixture: national 9a…01 "Test National"; orgs 0a…01, 0a…02; aa…01 chapter admin; aa…09 becomes platform admin.
SELECT t.ok(suggest_national_code('Sigma Nu Fraternity, Inc.') = 'snu' AND suggest_national_code('Sigma Alpha Epsilon') = 'sae' AND suggest_national_code('Acacia') = 'aca' AND suggest_national_code('Pi Kappa Phi') = suggest_national_code('Phi Kappa Psi'), 'a first guess at a national code, which can collide');
SELECT t.ok((SELECT code = 'tna' FROM parent_organizations WHERE id = '9a000000-0000-0000-0000-000000000001'), 'a national already here was given its guess');

BEGIN;
INSERT INTO universities (id, name, abbreviation) VALUES ('1c000000-0000-0000-0000-000000000001', 'Sample Institute', 'S.I.T.'), ('1c000000-0000-0000-0000-000000000002', 'Other State', 'OSU');
SELECT t.ok(t.rows($$UPDATE parent_organizations SET code = 'SNU'$$) < 0 AND t.rows($$UPDATE parent_organizations SET code = 'sn'$$) < 0 AND t.rows($$UPDATE parent_organizations SET code = 'snuu'$$) < 0, 'a national code is exactly three small letters');
SELECT t.ok(t.rows($$UPDATE universities SET code = 'm' WHERE id = '1c000000-0000-0000-0000-000000000001'$$) < 0 AND t.rows($$UPDATE universities SET code = 'purdues' WHERE id = '1c000000-0000-0000-0000-000000000001'$$) < 0 AND t.rows($$UPDATE universities SET code = '1mit' WHERE id = '1c000000-0000-0000-0000-000000000001'$$) < 0 AND t.rows($$UPDATE universities SET code = 'purdue' WHERE id = '1c000000-0000-0000-0000-000000000001'$$) = 1, 'a school code is two to six letters or digits, starting with a letter');
UPDATE universities SET code = 'sit' WHERE id = '1c000000-0000-0000-0000-000000000001';
SELECT t.ok(t.rows($$UPDATE universities SET code = 'sit' WHERE id = '1c000000-0000-0000-0000-000000000002'$$) < 0, 'two schools cannot share a code');
UPDATE parent_organizations SET code = 'snu' WHERE id = '9a000000-0000-0000-0000-000000000001';

-- a new chapter is built from the two parts
INSERT INTO organizations (id, name, slug, org_type, parent_organization_id, university_id) VALUES ('0a000000-0000-0000-0000-0000000000c1', 'Epsilon Theta', 'et-x', 'chapter', '9a000000-0000-0000-0000-000000000001', '1c000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT code = 'snu-sit' FROM organizations WHERE id = '0a000000-0000-0000-0000-0000000000c1'), 'a new chapter gets national code, hyphen, school code');
INSERT INTO organizations (id, name, slug, org_type, parent_organization_id, university_id) VALUES ('0a000000-0000-0000-0000-0000000000c2', 'Colony', 'col-x', 'chapter', '9a000000-0000-0000-0000-000000000001', '1c000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT code = 'snu-sit-2' FROM organizations WHERE id = '0a000000-0000-0000-0000-0000000000c2'), 'a second one at the same school gets a number');
INSERT INTO organizations (id, name, slug, org_type, parent_organization_id, university_id) VALUES ('0a000000-0000-0000-0000-0000000000c3', 'Gamma', 'g-x', 'chapter', '9a000000-0000-0000-0000-000000000001', '1c000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT code = 'snu-osu' FROM organizations WHERE id = '0a000000-0000-0000-0000-0000000000c3'), 'a school with no code yet falls back to its abbreviation');

-- changing a code keeps the old one working
UPDATE organizations SET code = 'snu-tech' WHERE id = '0a000000-0000-0000-0000-0000000000c1';
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(current_organization_code('snu-sit') = 'snu-tech' AND current_organization_code('SNU-SIT ') = 'snu-tech' AND current_organization_code('nothing') IS NULL, 'the old code leads to the new one, for anyone signed in');
SELECT t.ok(t.rows($$SELECT * FROM organization_code_aliases$$) < 0, 'the list of old codes cannot be read directly');
RESET ROLE;
SELECT t.ok(t.rows($$UPDATE organizations SET code = 'snu-sit' WHERE id = '0a000000-0000-0000-0000-0000000000c3'$$) < 0, 'another chapter cannot take a code that still redirects');
INSERT INTO organizations (id, name, slug, org_type, parent_organization_id, university_id) VALUES ('0a000000-0000-0000-0000-0000000000c4', 'Third', 't-x', 'chapter', '9a000000-0000-0000-0000-000000000001', '1c000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT code = 'snu-sit-3' FROM organizations WHERE id = '0a000000-0000-0000-0000-0000000000c4'), 'and a generated code steps past it');
UPDATE organizations SET code = 'snu-sit' WHERE id = '0a000000-0000-0000-0000-0000000000c1';
SELECT t.ok((SELECT count(*) = 1 AND min(code) = 'snu-tech' FROM organization_code_aliases WHERE organization_id = '0a000000-0000-0000-0000-0000000000c1'), 'a chapter can take its own old code back');

-- rebuilding
UPDATE universities SET code = 'osu' WHERE id = '1c000000-0000-0000-0000-000000000002';
UPDATE parent_organizations SET code = 'sgn' WHERE id = '9a000000-0000-0000-0000-000000000001';
SELECT t.ok((SELECT code = 'snu-osu' FROM organizations WHERE id = '0a000000-0000-0000-0000-0000000000c3'), 'changing a national code does not move its chapters');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT rebuild_organization_code('0a000000-0000-0000-0000-0000000000c3')$$) < 0, 'a chapter admin cannot rebuild a code');
SELECT t.ok(t.rows($$UPDATE parent_organizations SET code = 'abc'$$) <= 0 AND t.rows($$UPDATE universities SET code = 'abc' WHERE id = '1c000000-0000-0000-0000-000000000002'$$) <= 0, 'nor set a national or school code');
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(rebuild_organization_code('0a000000-0000-0000-0000-0000000000c3') = 'sgn-osu', 'a platform admin can rebuild one chapter''s code');
SELECT t.ok(current_organization_code('snu-osu') = 'sgn-osu', 'and its old code redirects');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('anon', 'current_organization_code(text)', 'execute') AND NOT has_function_privilege('authenticated', 'generate_organization_code(uuid, text, uuid, uuid)', 'execute') AND NOT has_function_privilege('anon', 'rebuild_organization_code(uuid)', 'execute'), 'the public key cannot look up or rebuild codes');
