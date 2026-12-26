-- Phase 28.2: the kinds of group a national allows beside a chapter.
--
-- Until now the setup step offered a fixed three (housing corporation,
-- alumni chapter, advisory board). Each national now keeps its own list:
-- a kind names the group in that national's words, says how it relates
-- to the chapter (which decides what it may see of it), which parts of
-- the app it starts with, and which add-on plan it is put on.
-- `groups.group_type` stays free text; a kind is found by
-- (the organization's national, group_type).

CREATE TABLE group_kinds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_organization_id uuid NOT NULL REFERENCES parent_organizations(id) ON DELETE CASCADE,
  -- becomes groups.group_type
  slug text NOT NULL CHECK (slug ~ '^[a-z][a-z0-9_]{1,40}$' AND slug <> 'chapter'),
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 60),
  description text CHECK (description IS NULL OR char_length(description) <= 300),
  -- how the group relates to the chapter; its default_permissions are
  -- what the group may see of the chapter
  relationship_type_id uuid NOT NULL REFERENCES org_relationship_types(id),
  -- the add-on plan a new group of this kind is put on; NULL = none
  plan_id uuid REFERENCES subscription_plans(id) ON DELETE SET NULL,
  -- feature keys a new group of this kind starts with; NULL = the usual
  -- platform and national defaults
  features text[],
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_organization_id, slug)
);

ALTER TABLE group_kinds ENABLE ROW LEVEL SECURITY;
CREATE POLICY group_kinds_select ON group_kinds FOR SELECT TO authenticated
  USING ((SELECT is_platform_admin()));
CREATE POLICY group_kinds_insert ON group_kinds FOR INSERT TO authenticated
  WITH CHECK ((SELECT is_platform_admin()));
CREATE POLICY group_kinds_update ON group_kinds FOR UPDATE TO authenticated
  USING ((SELECT is_platform_admin()))
  WITH CHECK ((SELECT is_platform_admin()));
-- no delete: a kind is retired, since existing groups still carry its slug
REVOKE ALL ON group_kinds FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON group_kinds TO authenticated;

-- A kind may only point at an add-on plan, and its slug and national do
-- not change once groups may carry it.
CREATE FUNCTION check_group_kind() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.slug <> OLD.slug
       OR NEW.parent_organization_id <> OLD.parent_organization_id) THEN
    RAISE EXCEPTION 'A kind keeps its national and its short name';
  END IF;
  IF NEW.plan_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM subscription_plans WHERE id = NEW.plan_id AND applies_to = 'secondary') THEN
    RAISE EXCEPTION 'Choose an add-on group plan';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION check_group_kind() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER group_kinds_check BEFORE INSERT OR UPDATE ON group_kinds
  FOR EACH ROW EXECUTE FUNCTION check_group_kind();

-- The kind a group belongs to, if its national has one for its type.
CREATE FUNCTION group_kind_for(p_organization_id uuid, p_group_type text) RETURNS group_kinds
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT k.* FROM group_kinds k
  JOIN organizations o ON o.parent_organization_id = k.parent_organization_id
  WHERE o.id = p_organization_id AND k.slug = p_group_type
$$;
REVOKE ALL ON FUNCTION group_kind_for(uuid, text) FROM PUBLIC, anon, authenticated;

-- A new add-on group starts with its kind's features.
CREATE FUNCTION apply_group_kind_features() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_kind group_kinds;
BEGIN
  IF NEW.is_primary IS TRUE OR NEW.group_type IS NULL THEN
    RETURN NEW;
  END IF;
  v_kind := group_kind_for(NEW.organization_id, NEW.group_type);
  IF v_kind.id IS NULL OR v_kind.features IS NULL THEN
    RETURN NEW;
  END IF;
  -- every key the group would have had goes off, then the kind's go on
  NEW.features :=
    COALESCE((SELECT jsonb_object_agg(k, false)
              FROM jsonb_object_keys(COALESCE(NEW.features, '{}'::jsonb)) AS k), '{}'::jsonb)
    || COALESCE((SELECT jsonb_object_agg(f, true) FROM unnest(v_kind.features) AS f), '{}'::jsonb);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION apply_group_kind_features() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER groups_apply_kind_features BEFORE INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION apply_group_kind_features();

-- ...and with its kind's plan. Recorded as a free trial with no end
-- date: nothing is charged, but the price it will carry is on record.
CREATE OR REPLACE FUNCTION create_group_subscription() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_kind group_kinds;
  v_plan subscription_plans%ROWTYPE;
BEGIN
  INSERT INTO group_subscriptions (group_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  IF NEW.is_primary IS TRUE OR NEW.group_type IS NULL THEN
    RETURN NEW;
  END IF;
  v_kind := group_kind_for(NEW.organization_id, NEW.group_type);
  IF v_kind.plan_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT * INTO v_plan FROM subscription_plans
   WHERE id = v_kind.plan_id AND applies_to = 'secondary' AND is_active;
  IF FOUND THEN
    UPDATE group_subscriptions SET
      plan_id = v_plan.id, plan_name = v_plan.name, status = 'trial',
      flat_price_cents = v_plan.flat_price_cents, yearly_months = v_plan.yearly_months,
      features = v_plan.features, updated_at = now()
    WHERE group_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION create_group_subscription() FROM PUBLIC, anon, authenticated;

-- Every national starts with the three kinds the setup step offered
-- before, each on the starting add-on plan.
INSERT INTO group_kinds (parent_organization_id, slug, name, description, relationship_type_id, plan_id, sort_order)
SELECT p.id, k.slug, k.name, k.description, t.id,
       (SELECT id FROM subscription_plans WHERE name = 'Add-on group' AND applies_to = 'secondary'),
       k.ord
FROM parent_organizations p
CROSS JOIN (VALUES
  ('housing_corp', 'Housing corporation', 'The alumni body that owns or manages the house.', 'oversees', 1),
  ('alumni_chapter', 'Alumni chapter', 'Alumni of the chapter, organised as their own group.', 'advises', 2),
  ('advisory_board', 'Advisory board', 'Advisers who guide the chapter''s officers.', 'advises', 3)
) AS k(slug, name, description, relationship, ord)
JOIN org_relationship_types t ON t.slug = k.relationship
ON CONFLICT DO NOTHING;

-- A national added later starts with the same three.
CREATE FUNCTION seed_group_kinds() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO group_kinds (parent_organization_id, slug, name, description, relationship_type_id, plan_id, sort_order)
  SELECT NEW.id, k.slug, k.name, k.description, t.id,
         (SELECT id FROM subscription_plans
           WHERE applies_to = 'secondary' AND is_active ORDER BY sort_order, name LIMIT 1),
         k.ord
  FROM (VALUES
    ('housing_corp', 'Housing corporation', 'The alumni body that owns or manages the house.', 'oversees', 1),
    ('alumni_chapter', 'Alumni chapter', 'Alumni of the chapter, organised as their own group.', 'advises', 2),
    ('advisory_board', 'Advisory board', 'Advisers who guide the chapter''s officers.', 'advises', 3)
  ) AS k(slug, name, description, relationship, ord)
  JOIN org_relationship_types t ON t.slug = k.relationship
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION seed_group_kinds() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER parent_organizations_seed_kinds AFTER INSERT ON parent_organizations
  FOR EACH ROW EXECUTE FUNCTION seed_group_kinds();

-- The setup step now takes a kind. It adds the group through the
-- existing provisioning function with the kind's type and relationship,
-- so nothing about the group itself is trusted from the browser.
CREATE FUNCTION provision_group_of_kind(
  p_organization_id uuid,
  p_kind_id uuid,
  p_group_name text,
  p_group_slug text,
  p_active boolean,
  p_admin_email text,
  p_admin_name text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_kind group_kinds;
  v_relationship text;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can provision groups';
  END IF;
  SELECT k.* INTO v_kind FROM group_kinds k
  JOIN organizations o ON o.parent_organization_id = k.parent_organization_id
  WHERE k.id = p_kind_id AND o.id = p_organization_id AND k.is_active;
  IF v_kind.id IS NULL THEN
    RAISE EXCEPTION 'That kind of group is not offered for this chapter';
  END IF;
  SELECT slug INTO v_relationship FROM org_relationship_types WHERE id = v_kind.relationship_type_id;
  RETURN provision_advisory_group(p_organization_id, p_group_name, p_group_slug, v_kind.slug,
                                  v_relationship, p_active, p_admin_email, p_admin_name);
END;
$$;
REVOKE ALL ON FUNCTION provision_group_of_kind(uuid, uuid, text, text, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION provision_group_of_kind(uuid, uuid, text, text, boolean, text, text) TO authenticated;
