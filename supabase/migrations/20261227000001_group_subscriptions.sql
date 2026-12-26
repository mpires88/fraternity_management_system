-- Phase 28.1: subscription plans and one subscription per group.
--
-- A record only. Nothing is charged and nothing in the app is blocked by
-- it yet. The chapter (the primary group) is the core subscription, priced
-- per member per month with a minimum; every other group is an add-on at a
-- flat price. Platform admins create and change plans over time; a group
-- keeps the terms it was given until a platform admin moves it.

CREATE TABLE subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 60),
  description text CHECK (description IS NULL OR char_length(description) <= 300),
  -- 'primary' = the chapter itself; 'secondary' = any other group
  applies_to text NOT NULL CHECK (applies_to IN ('primary', 'secondary')),
  -- monthly prices in cents. A primary plan is per member with a floor;
  -- a secondary plan is flat.
  price_per_member_cents integer CHECK (price_per_member_cents BETWEEN 0 AND 100000),
  minimum_cents integer CHECK (minimum_cents BETWEEN 0 AND 10000000),
  flat_price_cents integer CHECK (flat_price_cents BETWEEN 0 AND 10000000),
  -- paying yearly costs this many months (10 = two months free)
  yearly_months smallint NOT NULL DEFAULT 10 CHECK (yearly_months BETWEEN 1 AND 12),
  -- feature keys from lib/constants/features.ts
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (applies_to = 'primary' AND price_per_member_cents IS NOT NULL AND flat_price_cents IS NULL)
    OR (applies_to = 'secondary' AND flat_price_cents IS NOT NULL
        AND price_per_member_cents IS NULL AND minimum_cents IS NULL)
  )
);
CREATE UNIQUE INDEX subscription_plans_name_key ON subscription_plans (lower(btrim(name)));

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
-- Platform admins only. A group's admins read their own terms from
-- group_subscriptions, which carries a copy.
CREATE POLICY subscription_plans_select ON subscription_plans FOR SELECT TO authenticated
  USING ((SELECT is_platform_admin()));
CREATE POLICY subscription_plans_insert ON subscription_plans FOR INSERT TO authenticated
  WITH CHECK ((SELECT is_platform_admin()));
CREATE POLICY subscription_plans_update ON subscription_plans FOR UPDATE TO authenticated
  USING ((SELECT is_platform_admin()))
  WITH CHECK ((SELECT is_platform_admin()));
-- no delete: a plan is retired (is_active = false), so history keeps its name
REVOKE ALL ON subscription_plans FROM anon;
REVOKE DELETE ON subscription_plans FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON subscription_plans TO authenticated;

CREATE TABLE group_subscriptions (
  group_id uuid PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES subscription_plans(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'complimentary'
    CHECK (status IN ('complimentary', 'trial', 'active', 'past_due', 'cancelled')),
  billing_period text NOT NULL DEFAULT 'monthly' CHECK (billing_period IN ('monthly', 'yearly')),
  -- the terms this group was given: a copy, so editing a plan later does
  -- not change what an existing subscriber owes or gets
  plan_name text,
  price_per_member_cents integer,
  minimum_cents integer,
  flat_price_cents integer,
  yearly_months smallint NOT NULL DEFAULT 10,
  features text[],
  trial_ends_on date,
  renews_on date,
  past_due_since date,
  billing_name text CHECK (billing_name IS NULL OR char_length(billing_name) <= 120),
  billing_email text CHECK (billing_email IS NULL OR billing_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE group_subscriptions ENABLE ROW LEVEL SECURITY;
-- The group's own admins and platform admins. Not members, and not the
-- admins of a related group.
CREATE POLICY group_subscriptions_select ON group_subscriptions FOR SELECT TO authenticated
  USING (
    (SELECT is_platform_admin())
    OR group_id IN (SELECT get_my_admin_group_ids())
  );
-- no direct writes: set_group_subscription and set_billing_contact only
REVOKE ALL ON group_subscriptions FROM anon;
REVOKE ALL ON group_subscriptions FROM authenticated;
GRANT SELECT ON group_subscriptions TO authenticated;

CREATE TABLE subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  paid_on date NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  period_start date,
  period_end date,
  member_count integer,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscription_payments_group_idx ON subscription_payments (group_id, paid_on DESC);

ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_payments_select ON subscription_payments FOR SELECT TO authenticated
  USING (
    (SELECT is_platform_admin())
    OR group_id IN (SELECT get_my_admin_group_ids())
  );
-- no writes from the app: rows arrive with billing, which is not built
REVOKE ALL ON subscription_payments FROM anon;
REVOKE ALL ON subscription_payments FROM authenticated;
GRANT SELECT ON subscription_payments TO authenticated;

-- Every group has a subscription row from the start.
INSERT INTO group_subscriptions (group_id) SELECT id FROM groups ON CONFLICT DO NOTHING;

CREATE FUNCTION create_group_subscription() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO group_subscriptions (group_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION create_group_subscription() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER groups_create_subscription AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION create_group_subscription();

-- Members a per-member plan counts: people with a current membership who
-- are not alumni and not expelled.
CREATE FUNCTION subscription_member_count(p_group_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(DISTINCT gm.person_id)::integer
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE gm.group_id = p_group_id
    AND gm.ended_at IS NULL
    AND sd.slug NOT IN ('alumni', 'alumni_brother', 'expelled')
$$;
REVOKE ALL ON FUNCTION subscription_member_count(uuid) FROM PUBLIC, anon, authenticated;

-- What a group's admins (and platform admins) see: the row plus the count.
CREATE FUNCTION get_group_subscription(p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v jsonb;
BEGIN
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_admin_group_ids())) THEN
    RETURN NULL;
  END IF;
  SELECT to_jsonb(s) || jsonb_build_object(
           'is_primary', g.is_primary IS TRUE,
           'member_count', subscription_member_count(g.id)
         )
    INTO v
  FROM group_subscriptions s JOIN groups g ON g.id = s.group_id
  WHERE s.group_id = p_group_id;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION get_group_subscription(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_group_subscription(uuid) TO authenticated;

-- Platform admins: every group with its subscription.
CREATE FUNCTION list_group_subscriptions() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can list subscriptions';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(to_jsonb(s) || jsonb_build_object(
             'group_name', g.name,
             'group_type', g.group_type,
             'is_primary', g.is_primary IS TRUE,
             'organization_name', o.name,
             'organization_code', o.code,
             'member_count', subscription_member_count(g.id)
           ) ORDER BY o.name, g.is_primary DESC NULLS LAST, g.name)
    FROM group_subscriptions s
    JOIN groups g ON g.id = s.group_id
    JOIN organizations o ON o.id = g.organization_id
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION list_group_subscriptions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION list_group_subscriptions() TO authenticated;

-- Platform admins put a group on a plan, or change its standing. Choosing
-- a plan copies that plan's current terms onto the group; p_plan_id NULL
-- keeps the terms it has. Complimentary clears the plan.
CREATE FUNCTION set_group_subscription(
  p_group_id uuid,
  p_plan_id uuid,
  p_status text,
  p_billing_period text,
  p_trial_ends_on date,
  p_renews_on date
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_primary boolean;
  v_plan subscription_plans%ROWTYPE;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can change a subscription';
  END IF;
  SELECT is_primary IS TRUE INTO v_primary FROM groups WHERE id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group not found';
  END IF;
  IF p_status NOT IN ('complimentary', 'trial', 'active', 'past_due', 'cancelled') THEN
    RAISE EXCEPTION 'Unknown status';
  END IF;
  IF p_billing_period NOT IN ('monthly', 'yearly') THEN
    RAISE EXCEPTION 'Unknown billing period';
  END IF;

  INSERT INTO group_subscriptions (group_id) VALUES (p_group_id) ON CONFLICT DO NOTHING;

  IF p_plan_id IS NOT NULL THEN
    SELECT * INTO v_plan FROM subscription_plans WHERE id = p_plan_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Plan not found';
    END IF;
    IF v_plan.applies_to <> (CASE WHEN v_primary THEN 'primary' ELSE 'secondary' END) THEN
      RAISE EXCEPTION 'That plan is not for this kind of group';
    END IF;
    UPDATE group_subscriptions SET
      plan_id = v_plan.id,
      plan_name = v_plan.name,
      price_per_member_cents = v_plan.price_per_member_cents,
      minimum_cents = v_plan.minimum_cents,
      flat_price_cents = v_plan.flat_price_cents,
      yearly_months = v_plan.yearly_months,
      features = v_plan.features
    WHERE group_id = p_group_id;
  ELSIF p_status <> 'complimentary'
        AND (SELECT plan_name IS NULL FROM group_subscriptions WHERE group_id = p_group_id) THEN
    RAISE EXCEPTION 'Choose a plan first';
  END IF;

  IF p_status = 'complimentary' THEN
    UPDATE group_subscriptions SET
      plan_id = NULL, plan_name = NULL, price_per_member_cents = NULL, minimum_cents = NULL,
      flat_price_cents = NULL, features = NULL
    WHERE group_id = p_group_id;
  END IF;

  UPDATE group_subscriptions SET
    status = p_status,
    billing_period = p_billing_period,
    trial_ends_on = CASE WHEN p_status = 'trial' THEN p_trial_ends_on END,
    -- for a cancelled subscription this is the end of the period paid for
    renews_on = CASE WHEN p_status IN ('active', 'past_due', 'cancelled') THEN p_renews_on END,
    past_due_since = CASE
      WHEN p_status <> 'past_due' THEN NULL
      ELSE COALESCE(past_due_since, group_today(p_group_id))
    END,
    updated_at = now()
  WHERE group_id = p_group_id;
END;
$$;
REVOKE ALL ON FUNCTION set_group_subscription(uuid, uuid, text, text, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_group_subscription(uuid, uuid, text, text, date, date) TO authenticated;

-- The group's own admins (or a platform admin) say who gets the bill.
CREATE FUNCTION set_billing_contact(p_group_id uuid, p_name text, p_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name text := NULLIF(btrim(COALESCE(p_name, '')), '');
  v_email text := NULLIF(lower(btrim(COALESCE(p_email, ''))), '');
BEGIN
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_admin_group_ids())) THEN
    RAISE EXCEPTION 'Only this group''s admins can change its billing contact';
  END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'That email address does not look right';
  END IF;
  IF char_length(COALESCE(v_name, '')) > 120 THEN
    RAISE EXCEPTION 'That name is too long';
  END IF;
  UPDATE group_subscriptions
    SET billing_name = v_name, billing_email = v_email, updated_at = now()
  WHERE group_id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group not found';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION set_billing_contact(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_billing_contact(uuid, text, text) TO authenticated;

-- Starting plans. Prices are placeholders a platform admin can change;
-- nothing is charged.
INSERT INTO subscription_plans
  (name, description, applies_to, price_per_member_cents, minimum_cents, flat_price_cents, features, sort_order)
VALUES
  ('Essentials', 'Roster, events, polls and documents.', 'primary', 150, 3750, NULL,
   ARRAY['members', 'events'], 1),
  ('Operations', 'Essentials plus subgroups, recruitment and house issues.', 'primary', 300, 7500, NULL,
   ARRAY['members', 'events', 'subgroups', 'recruitment', 'issues', 'house'], 2),
  ('Complete', 'Operations plus budget and reimbursements.', 'primary', 450, 11250, NULL,
   ARRAY['members', 'events', 'subgroups', 'recruitment', 'issues', 'house', 'budget'], 3),
  ('Add-on group', 'A housing corporation, alumni chapter, advisory board or similar group.', 'secondary',
   NULL, NULL, 5000, ARRAY['members', 'events', 'subgroups', 'issues', 'house', 'budget'], 10);
