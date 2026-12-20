-- Synthetic tenant for offline RLS tests. Fixed ids so tests can name rows.
-- One organization, three groups (chapter + SNHC + alumni chapter), and a
-- second unrelated organization to prove isolation.
SET client_min_messages = warning;

-- Flags as the live table has them: the schema dump carries no rows, so the
-- Phase 18 migration's data changes (can_view_requirements, can_view_alumni,
-- proposed_by below) must be repeated here.
INSERT INTO org_relationship_types (slug, name, default_permissions) VALUES
  ('oversees','Oversees','{"can_view_members":true,"can_view_leadership":true,"can_view_financials":true,"can_view_events":true,"can_view_documents":true,"can_view_housing":true,"can_view_roster_count":true,"can_view_requirements":true,"can_view_alumni":true}'),
  ('advises','Advises','{"can_view_members":true,"can_view_leadership":true,"can_view_financials":false,"can_view_events":true,"can_view_documents":false,"can_view_housing":false,"can_view_roster_count":true,"can_view_requirements":false,"can_view_alumni":true}'),
  ('supports','Supports','{"can_view_members":false,"can_view_leadership":true,"can_view_financials":false,"can_view_events":true,"can_view_documents":false,"can_view_housing":false,"can_view_roster_count":true,"can_view_requirements":false,"can_view_alumni":true}')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO status_definitions (id, name, slug, is_base, group_id) VALUES
  ('5a000000-0000-0000-0000-000000000001','Active','active',true,NULL),
  ('5a000000-0000-0000-0000-000000000002','Alumni Brother','alumni_brother',true,NULL),
  ('5a000000-0000-0000-0000-000000000003','Expelled','expelled',true,NULL);

INSERT INTO parent_organizations (id, name, org_type, slug) VALUES
  ('9a000000-0000-0000-0000-000000000001','Test National','fraternity','test-national');
INSERT INTO organizations (id, name, slug, org_type, parent_organization_id) VALUES
  ('0a000000-0000-0000-0000-000000000001','Test Chapter Org','test-org','chapter','9a000000-0000-0000-0000-000000000001'),
  ('0a000000-0000-0000-0000-000000000002','Other Org','other-org','chapter','9a000000-0000-0000-0000-000000000001');

INSERT INTO groups (id, organization_id, name, slug, group_type, is_primary) VALUES
  ('6a000000-0000-0000-0000-000000000001','0a000000-0000-0000-0000-000000000001','Chapter','chapter','chapter',true),
  ('6a000000-0000-0000-0000-000000000002','0a000000-0000-0000-0000-000000000001','Housing Corp','snhc','housing_corp',false),
  ('6a000000-0000-0000-0000-000000000003','0a000000-0000-0000-0000-000000000001','Alumni Chapter','alumni','advisory_board',false),
  ('6a000000-0000-0000-0000-000000000004','0a000000-0000-0000-0000-000000000001','Advisory Group','advisory','advisory_board',false),
  ('6a000000-0000-0000-0000-000000000009','0a000000-0000-0000-0000-000000000002','Other Chapter','chapter','chapter',true);

-- role types: one full + one limited per group (ids: 7a..GR where G=group, R=1 full / 2 limited)
INSERT INTO role_types (id, group_id, name, slug, access_level)
SELECT ('7a000000-0000-0000-0000-0000000000' || right(g.id::text,1) || r.n)::uuid, g.id, r.name, r.slug, r.lvl
FROM groups g, (VALUES (1,'Officer','officer','full'),(2,'Member','member','limited')) r(n,name,slug,lvl);

-- people: auth id aa..NN, person id bb..NN
CREATE TEMP TABLE _p (n int, name text);
INSERT INTO _p VALUES
  (1,'Chapter Officer'),(2,'Chapter Member'),(3,'Chapter Alumnus'),
  (4,'SNHC Admin'),(5,'SNHC Member'),
  (6,'Alumni Chapter Admin'),(7,'Advisory Admin'),
  (8,'Other Org Officer'),(9,'Outsider');
INSERT INTO auth.users (id, email)
SELECT ('aa000000-0000-0000-0000-0000000000' || lpad(n::text,2,'0'))::uuid, 'p'||n||'@test.com' FROM _p;
INSERT INTO persons (id, full_name, school_email, auth_user_id)
SELECT ('bb000000-0000-0000-0000-0000000000' || lpad(n::text,2,'0'))::uuid, name, 'p'||n||'@test.com',
       ('aa000000-0000-0000-0000-0000000000' || lpad(n::text,2,'0'))::uuid FROM _p;
INSERT INTO person_sensitive_details (person_id, street_address)
SELECT ('bb000000-0000-0000-0000-0000000000' || lpad(n::text,2,'0'))::uuid, n||' Private St' FROM _p WHERE n <= 3;

-- memberships (person n, group g, role r 1=full 2=limited, status s)
INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id)
SELECT ('bb000000-0000-0000-0000-0000000000' || lpad(m.n::text,2,'0'))::uuid,
       ('6a000000-0000-0000-0000-00000000000' || m.g)::uuid,
       ('7a000000-0000-0000-0000-0000000000' || m.g || m.r)::uuid,
       ('5a000000-0000-0000-0000-00000000000' || m.s)::uuid
FROM (VALUES (1,1,1,1),(2,1,2,1),(3,1,2,2),(4,2,1,1),(5,2,2,1),(6,3,1,1),(7,4,1,1),(8,9,1,1)) m(n,g,r,s);

-- relationships: SNHC oversees, Alumni Chapter supports, Advisory advises but is dormant (pending)
INSERT INTO group_relationships (id, parent_group_id, child_group_id, relationship_type_id, status, settings)
SELECT ('4a000000-0000-0000-0000-00000000000' || x.p)::uuid,
       ('6a000000-0000-0000-0000-00000000000' || x.p)::uuid,
       '6a000000-0000-0000-0000-000000000001', t.id, x.st, '{"proposed_by":"parent"}'::jsonb
FROM (VALUES (2,'oversees','active'),(3,'supports','active'),(4,'advises','pending')) x(p,slug,st)
JOIN org_relationship_types t ON t.slug = x.slug;

-- a term, an officer position held by the chapter officer
INSERT INTO term_definitions (id, group_id, name, slug, ordinal, start_month, start_day, end_month, end_day) VALUES
  ('2a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Spring','spring',1,2,1,5,31);
INSERT INTO terms (id, group_id, definition_id, name, year, starts_on, ends_on, has_elections, has_budget, has_rollover, has_rush, officer_selection, status) VALUES
  ('3a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','2a000000-0000-0000-0000-000000000001','Spring 2027',2027,'2027-02-01','2027-05-31',false,false,false,false,'elected','active');
INSERT INTO positions (id, group_id, title, slug) VALUES
  ('1a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Commander','commander');
INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
  ('1a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');

-- a requirement assigned to the chapter member
INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, requires_verification) VALUES
  ('8a000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Dues','task',true);
INSERT INTO requirement_assignments (id, requirement_id, person_id) VALUES
  ('8b000000-0000-0000-0000-000000000001','8a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002');

-- a signed-contract packet and an ordinary document in the chapter
INSERT INTO documents (id, group_id, title, kind, created_by) VALUES
  ('da000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Housing contract','contract','bb000000-0000-0000-0000-000000000001'),
  ('da000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','Bylaws','other','bb000000-0000-0000-0000-000000000001');
INSERT INTO document_packages (id, document_id, group_id, created_by, signing_status) VALUES
  ('db000000-0000-0000-0000-000000000001','da000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','pending_signatures');

-- more requirements for the chapter member: a self-serve task and a payment
INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, requires_verification, amount_cents) VALUES
  ('8a000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Read the handbook','task',false,NULL),
  ('8a000000-0000-0000-0000-000000000003','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Spring dues','payment',false,10000);
INSERT INTO requirement_assignments (id, requirement_id, person_id) VALUES
  ('8b000000-0000-0000-0000-000000000002','8a000000-0000-0000-0000-000000000002','bb000000-0000-0000-0000-000000000002'),
  ('8b000000-0000-0000-0000-000000000003','8a000000-0000-0000-0000-000000000003','bb000000-0000-0000-0000-000000000002');
