-- Phase 28.6: plans a platform admin can shape freely.
--
-- Until now a chapter plan had to be priced per member and only an add-on
-- plan could be flat or limit people. Owner, 2026-12-29: a "house issues
-- only" product is a flat price per house a month, bought by the chapter
-- or by another group (each buys its own), covering 10 people with more
-- sold in tens. So:
--   * a plan is for chapters, for other groups, or for either
--   * any plan is priced per member (with an optional minimum) or flat
--   * a flat plan may limit people, and says WHO counts toward the limit:
--       officers — people who hold an office or an admin role (as before)
--       everyone — every current member who is not an alumnus, plus
--                  anyone who holds an office or an admin role

-- ── Plans ────────────────────────────────────────────────────────────────
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'subscription_plans'::regclass AND contype = 'c'
       AND (pg_get_constraintdef(oid) LIKE '%applies_to%')
  LOOP
    EXECUTE format('ALTER TABLE subscription_plans DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE subscription_plans
  ADD COLUMN people_counted text NOT NULL DEFAULT 'officers'
    CHECK (people_counted IN ('officers', 'everyone')),
  ADD CONSTRAINT subscription_plans_applies_to CHECK (applies_to IN ('primary', 'secondary', 'any')),
  -- one kind of price, never both
  ADD CONSTRAINT subscription_plans_price_kind CHECK (
    (price_per_member_cents IS NOT NULL AND flat_price_cents IS NULL)
    OR (flat_price_cents IS NOT NULL AND price_per_member_cents IS NULL AND minimum_cents IS NULL)
  ),
  -- a limit on people is all three numbers, and only on a flat price
  ADD CONSTRAINT subscription_plans_people_terms CHECK (
    (included_people IS NULL AND extra_block_size IS NULL AND extra_block_cents IS NULL)
    OR (flat_price_cents IS NOT NULL AND included_people IS NOT NULL
        AND extra_block_size IS NOT NULL AND extra_block_cents IS NOT NULL)
  );

ALTER TABLE group_subscriptions
  ADD COLUMN people_counted text NOT NULL DEFAULT 'officers'
    CHECK (people_counted IN ('officers', 'everyone'));

-- ── Who counts ───────────────────────────────────────────────────────────
CREATE FUNCTION subscription_people_mode(p_group_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT people_counted FROM group_subscriptions WHERE group_id = p_group_id), 'officers');
$$;
REVOKE ALL ON FUNCTION subscription_people_mode(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION subscription_person_counted(
  p_group_id uuid, p_person_id uuid, p_skip_membership uuid, p_skip_assignment uuid
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_memberships gm
    JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = p_group_id AND gm.person_id = p_person_id
      AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
      AND (rt.access_level = 'full'
           OR (subscription_people_mode(p_group_id) = 'everyone'
               AND sd.slug NOT IN ('alumni', 'alumni_brother')))
      AND gm.id IS DISTINCT FROM p_skip_membership
  ) OR EXISTS (
    SELECT 1 FROM position_assignments pa
    WHERE pa.group_id = p_group_id AND pa.person_id = p_person_id
      AND (pa.term_end IS NULL OR pa.term_end > group_today(p_group_id))
      AND pa.id IS DISTINCT FROM p_skip_assignment
  );
$$;

CREATE OR REPLACE FUNCTION subscription_people_count(p_group_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM (
    SELECT gm.person_id FROM group_memberships gm
    JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = p_group_id AND gm.ended_at IS NULL AND sd.slug <> 'expelled'
      AND (rt.access_level = 'full'
           OR (subscription_people_mode(p_group_id) = 'everyone'
               AND sd.slug NOT IN ('alumni', 'alumni_brother')))
    UNION
    SELECT pa.person_id FROM position_assignments pa
    WHERE pa.group_id = p_group_id
      AND (pa.term_end IS NULL OR pa.term_end > group_today(p_group_id))
  ) people;
$$;

-- Words for the two ways of counting, used in refusals.
CREATE FUNCTION subscription_people_words(p_group_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN subscription_people_mode(p_group_id) = 'everyone'
    THEN 'current members and officers'
    ELSE 'people who hold an office or an admin role' END;
$$;
REVOKE ALL ON FUNCTION subscription_people_words(uuid) FROM PUBLIC, anon, authenticated;

-- ── Copying a plan's people terms onto a subscription ────────────────────
CREATE OR REPLACE FUNCTION group_subscriptions_copy_people_terms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan subscription_plans%ROWTYPE;
BEGIN
  IF NEW.plan_id IS NULL THEN
    IF NEW.plan_name IS NULL THEN
      NEW.included_people := NULL; NEW.extra_block_size := NULL;
      NEW.extra_block_cents := NULL; NEW.approved_extra_blocks := 0;
      NEW.people_counted := 'officers';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.plan_id IS NOT DISTINCT FROM OLD.plan_id
     AND NEW.plan_name IS NOT DISTINCT FROM OLD.plan_name
     AND NEW.flat_price_cents IS NOT DISTINCT FROM OLD.flat_price_cents
     AND NEW.price_per_member_cents IS NOT DISTINCT FROM OLD.price_per_member_cents THEN
    RETURN NEW;  -- the plan was not applied again; the group keeps its terms
  END IF;
  SELECT * INTO v_plan FROM subscription_plans WHERE id = NEW.plan_id;
  NEW.included_people := v_plan.included_people;
  NEW.extra_block_size := v_plan.extra_block_size;
  NEW.extra_block_cents := v_plan.extra_block_cents;
  NEW.people_counted := v_plan.people_counted;
  IF v_plan.included_people IS NULL THEN
    NEW.approved_extra_blocks := 0;
  END IF;
  RETURN NEW;
END;
$$;

-- ── Putting a group on a plan: a plan may now be for either kind ─────────
CREATE OR REPLACE FUNCTION set_group_subscription(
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
    IF v_plan.applies_to NOT IN ('any', CASE WHEN v_primary THEN 'primary' ELSE 'secondary' END) THEN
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
    renews_on = CASE WHEN p_status IN ('active', 'past_due', 'cancelled') THEN p_renews_on END,
    past_due_since = CASE
      WHEN p_status <> 'past_due' THEN NULL
      ELSE COALESCE(past_due_since, group_today(p_group_id))
    END,
    updated_at = now()
  WHERE group_id = p_group_id;
END;
$$;

-- ── Approving more people: the refusal names who is counted ──────────────
CREATE OR REPLACE FUNCTION approve_extra_people(p_group_id uuid, p_blocks_to integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  q jsonb;
BEGIN
  q := extra_people_quote(p_group_id, p_blocks_to);  -- checks who is asking
  IF (q ->> 'blocks_to')::integer = (q ->> 'blocks_now')::integer THEN
    RAISE EXCEPTION 'That is what this group already has';
  END IF;
  IF (q ->> 'covers_to')::integer < (q ->> 'people_count')::integer THEN
    RAISE EXCEPTION 'That would not cover the % % there are now',
      q ->> 'people_count', subscription_people_words(p_group_id);
  END IF;
  INSERT INTO subscription_people_approvals
    (group_id, approved_by, blocks_from, blocks_to, block_size, block_cents, billing_period, part_charge_cents)
  VALUES (p_group_id, get_my_person_id(), (q ->> 'blocks_now')::integer, p_blocks_to,
          (q ->> 'block_size')::integer, (q ->> 'block_cents')::integer, q ->> 'billing_period',
          (q ->> 'part_charge_cents')::integer);
  UPDATE group_subscriptions SET approved_extra_blocks = p_blocks_to, updated_at = now()
   WHERE group_id = p_group_id;
END;
$$;

-- ── The limit itself ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION enforce_people_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s group_subscriptions%ROWTYPE;
  v_covers integer;
  v_people integer;
  v_old_counted boolean := false;
BEGIN
  IF (SELECT people_limit_enabled FROM platform_settings LIMIT 1) IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  SELECT * INTO s FROM group_subscriptions WHERE group_id = NEW.group_id;
  IF NOT FOUND OR s.included_people IS NULL THEN
    RETURN NULL;
  END IF;
  IF NOT subscription_person_counted(NEW.group_id, NEW.person_id, NULL, NULL) THEN
    RETURN NULL;
  END IF;
  -- They count for another reason as well: this row adds nobody.
  IF TG_TABLE_NAME = 'group_memberships' THEN
    IF subscription_person_counted(NEW.group_id, NEW.person_id, NEW.id, NULL) THEN RETURN NULL; END IF;
    IF TG_OP = 'UPDATE' AND OLD.group_id = NEW.group_id AND OLD.person_id = NEW.person_id THEN
      SELECT OLD.ended_at IS NULL AND sd.slug <> 'expelled'
             AND (rt.access_level = 'full'
                  OR (s.people_counted = 'everyone' AND sd.slug NOT IN ('alumni', 'alumni_brother')))
        INTO v_old_counted
      FROM role_types rt, status_definitions sd
      WHERE rt.id = OLD.role_type_id AND sd.id = OLD.status_id;
    END IF;
  ELSE
    IF subscription_person_counted(NEW.group_id, NEW.person_id, NULL, NEW.id) THEN RETURN NULL; END IF;
    IF TG_OP = 'UPDATE' AND OLD.group_id = NEW.group_id AND OLD.person_id = NEW.person_id THEN
      v_old_counted := OLD.term_end IS NULL OR OLD.term_end > group_today(NEW.group_id);
    END IF;
  END IF;
  IF v_old_counted IS TRUE THEN
    RETURN NULL;  -- they counted before this change too
  END IF;
  v_covers := s.included_people + s.approved_extra_blocks * s.extra_block_size;
  v_people := subscription_people_count(NEW.group_id);
  IF v_people > v_covers THEN
    RAISE EXCEPTION 'PEOPLE_LIMIT: This group''s plan covers % %, and this would make %. An admin of the group can approve more in Settings, under Subscription.',
      v_covers, subscription_people_words(NEW.group_id), v_people;
  END IF;
  RETURN NULL;
END;
$$;

-- ── The starting "house issues only" plan ────────────────────────────────
-- Placeholder prices, for either kind of group. A platform admin changes
-- them, or adds other products, on the Subscriptions page.
INSERT INTO subscription_plans
  (name, description, applies_to, flat_price_cents, features, sort_order,
   included_people, extra_block_size, extra_block_cents, people_counted)
VALUES
  ('House issues', 'Report and track problems in the house: photos, rooms, urgency and who is fixing it. One price per house.',
   'any', 3000, ARRAY['members', 'issues'], 20, 10, 10, 1000, 'everyone');
