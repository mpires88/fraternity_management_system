-- Phase 28.4: add-on groups priced by what they do, with a limit on people.
--
-- Two add-on plans, Advisory and Oversight, in place of one. A plan can
-- include a number of people; more are sold in blocks, and a group admin
-- has to approve each step up. "People" are those who can sign in and
-- act: anyone holding an office or an admin role in the group. Everyone
-- else on the group's list is free. The limit is enforced only when a
-- platform admin turns it on; until then it is a count on a screen.

ALTER TABLE subscription_plans
  ADD COLUMN included_people integer CHECK (included_people > 0),
  ADD COLUMN extra_block_size integer CHECK (extra_block_size > 0),
  ADD COLUMN extra_block_cents integer CHECK (extra_block_cents >= 0),
  ADD CONSTRAINT subscription_plans_people_terms CHECK (
    (included_people IS NULL AND extra_block_size IS NULL AND extra_block_cents IS NULL)
    OR (applies_to = 'secondary' AND included_people IS NOT NULL
        AND extra_block_size IS NOT NULL AND extra_block_cents IS NOT NULL)
  );

ALTER TABLE group_subscriptions
  ADD COLUMN included_people integer,
  ADD COLUMN extra_block_size integer,
  ADD COLUMN extra_block_cents integer,
  ADD COLUMN approved_extra_blocks integer NOT NULL DEFAULT 0
    CHECK (approved_extra_blocks BETWEEN 0 AND 100);

ALTER TABLE platform_settings
  ADD COLUMN people_limit_enabled boolean NOT NULL DEFAULT false;

-- Every time an admin agrees to more (or fewer) people: who, when, at
-- what price. Kept for good.
CREATE TABLE subscription_people_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  approved_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  blocks_from integer NOT NULL,
  blocks_to integer NOT NULL,
  block_size integer NOT NULL,
  block_cents integer NOT NULL,
  billing_period text NOT NULL,
  -- what the rest of the period under way costs; NULL when nothing is being charged
  part_charge_cents integer
);
CREATE INDEX subscription_people_approvals_group ON subscription_people_approvals (group_id, approved_at DESC);
ALTER TABLE subscription_people_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON subscription_people_approvals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON subscription_people_approvals TO authenticated;
CREATE POLICY subscription_people_approvals_select ON subscription_people_approvals FOR SELECT TO authenticated
  USING (is_platform_admin() OR group_id IN (SELECT get_my_admin_group_ids()));

-- ── Who counts ───────────────────────────────────────────────────────────
-- A person counts when they hold an admin role or a current office in the
-- group. The two skip arguments leave one row out, to ask "would they
-- count without this?".
CREATE FUNCTION subscription_person_counted(
  p_group_id uuid, p_person_id uuid, p_skip_membership uuid, p_skip_assignment uuid
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_memberships gm
    JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = p_group_id AND gm.person_id = p_person_id
      AND gm.ended_at IS NULL AND sd.slug <> 'expelled' AND rt.access_level = 'full'
      AND gm.id IS DISTINCT FROM p_skip_membership
  ) OR EXISTS (
    SELECT 1 FROM position_assignments pa
    WHERE pa.group_id = p_group_id AND pa.person_id = p_person_id
      AND (pa.term_end IS NULL OR pa.term_end > group_today(p_group_id))
      AND pa.id IS DISTINCT FROM p_skip_assignment
  );
$$;
REVOKE ALL ON FUNCTION subscription_person_counted(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION subscription_people_count(p_group_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM (
    SELECT gm.person_id FROM group_memberships gm
    JOIN role_types rt ON rt.id = gm.role_type_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = p_group_id AND gm.ended_at IS NULL
      AND sd.slug <> 'expelled' AND rt.access_level = 'full'
    UNION
    SELECT pa.person_id FROM position_assignments pa
    WHERE pa.group_id = p_group_id
      AND (pa.term_end IS NULL OR pa.term_end > group_today(p_group_id))
  ) people;
$$;
REVOKE ALL ON FUNCTION subscription_people_count(uuid) FROM PUBLIC, anon, authenticated;

-- ── Reading a subscription: now with the people count ────────────────────
CREATE OR REPLACE FUNCTION get_group_subscription(p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v jsonb;
BEGIN
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_admin_group_ids())) THEN
    RETURN NULL;
  END IF;
  SELECT to_jsonb(s) || jsonb_build_object(
           'is_primary', g.is_primary IS TRUE,
           'member_count', subscription_member_count(g.id),
           'people_count', subscription_people_count(g.id),
           'people_limit_enforced', (SELECT people_limit_enabled FROM platform_settings LIMIT 1) IS TRUE
         )
    INTO v
  FROM group_subscriptions s JOIN groups g ON g.id = s.group_id
  WHERE s.group_id = p_group_id;
  RETURN v;
END;
$$;

CREATE OR REPLACE FUNCTION list_group_subscriptions() RETURNS jsonb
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
             'member_count', subscription_member_count(g.id),
             'people_count', subscription_people_count(g.id)
           ) ORDER BY o.name, g.is_primary DESC NULLS LAST, g.name)
    FROM group_subscriptions s
    JOIN groups g ON g.id = s.group_id
    JOIN organizations o ON o.id = g.organization_id
  ), '[]'::jsonb);
END;
$$;

-- ── Copying a plan's people terms onto a subscription ────────────────────
-- Runs whenever the plan on a subscription changes, however it changed
-- (set_group_subscription, a new group of a kind). A plan with no limit
-- clears any blocks approved under the old one.
CREATE FUNCTION group_subscriptions_copy_people_terms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan subscription_plans%ROWTYPE;
BEGIN
  IF NEW.plan_id IS NULL THEN
    IF NEW.plan_name IS NULL THEN
      NEW.included_people := NULL; NEW.extra_block_size := NULL;
      NEW.extra_block_cents := NULL; NEW.approved_extra_blocks := 0;
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.plan_id IS NOT DISTINCT FROM OLD.plan_id
     AND NEW.plan_name IS NOT DISTINCT FROM OLD.plan_name
     AND NEW.flat_price_cents IS NOT DISTINCT FROM OLD.flat_price_cents THEN
    RETURN NEW;  -- the plan was not applied again; the group keeps its terms
  END IF;
  SELECT * INTO v_plan FROM subscription_plans WHERE id = NEW.plan_id;
  NEW.included_people := v_plan.included_people;
  NEW.extra_block_size := v_plan.extra_block_size;
  NEW.extra_block_cents := v_plan.extra_block_cents;
  IF v_plan.included_people IS NULL THEN
    NEW.approved_extra_blocks := 0;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION group_subscriptions_copy_people_terms() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER group_subscriptions_people_terms
  BEFORE INSERT OR UPDATE ON group_subscriptions
  FOR EACH ROW EXECUTE FUNCTION group_subscriptions_copy_people_terms();

-- ── What more people would cost ──────────────────────────────────────────
-- For the prompt an admin approves, and for the approval itself.
CREATE FUNCTION extra_people_quote(p_group_id uuid, p_blocks_to integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s group_subscriptions%ROWTYPE;
  v_people integer;
  v_today date;
  v_start date;
  v_part integer;
  v_period_price integer;
BEGIN
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_admin_group_ids())) THEN
    RAISE EXCEPTION 'Only an admin of this group can do that';
  END IF;
  SELECT * INTO s FROM group_subscriptions WHERE group_id = p_group_id;
  IF NOT FOUND OR s.included_people IS NULL THEN
    RAISE EXCEPTION 'This group''s plan has no limit on people';
  END IF;
  IF p_blocks_to IS NULL OR p_blocks_to < 0 OR p_blocks_to > 100 THEN
    RAISE EXCEPTION 'Choose between 0 and 100 extra blocks';
  END IF;
  v_people := subscription_people_count(p_group_id);
  v_today := group_today(p_group_id);
  v_period_price := s.extra_block_cents
    * (CASE WHEN s.billing_period = 'yearly' THEN s.yearly_months ELSE 1 END);
  -- Only a subscription that is being charged has a period under way.
  IF s.status = 'active' AND s.renews_on IS NOT NULL AND s.renews_on > v_today
     AND p_blocks_to > s.approved_extra_blocks THEN
    v_start := (s.renews_on - (CASE WHEN s.billing_period = 'yearly'
                 THEN interval '1 year' ELSE interval '1 month' END))::date;
    v_part := round(
      (p_blocks_to - s.approved_extra_blocks)::numeric * v_period_price
      -- never more than a whole period, when the renewal date is set further off
      * LEAST(s.renews_on - v_today, GREATEST(s.renews_on - v_start, 1))
      / GREATEST(s.renews_on - v_start, 1));
  END IF;
  RETURN jsonb_build_object(
    'people_count', v_people,
    'included_people', s.included_people,
    'block_size', s.extra_block_size,
    'block_cents', s.extra_block_cents,
    'billing_period', s.billing_period,
    'blocks_now', s.approved_extra_blocks,
    'blocks_to', p_blocks_to,
    'covers_now', s.included_people + s.approved_extra_blocks * s.extra_block_size,
    'covers_to', s.included_people + p_blocks_to * s.extra_block_size,
    'period_extra_cents', p_blocks_to * v_period_price,
    'part_charge_cents', v_part,
    'renews_on', s.renews_on
  );
END;
$$;
REVOKE ALL ON FUNCTION extra_people_quote(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION extra_people_quote(uuid, integer) TO authenticated;

-- A group admin agrees to cover more people (or gives blocks back).
-- Nothing is charged here: it is recorded for the next bill. Giving
-- blocks back is refused while the people there now would not fit.
CREATE FUNCTION approve_extra_people(p_group_id uuid, p_blocks_to integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  q jsonb;
BEGIN
  q := extra_people_quote(p_group_id, p_blocks_to);  -- checks who is asking
  IF (q ->> 'blocks_to')::integer = (q ->> 'blocks_now')::integer THEN
    RAISE EXCEPTION 'That is what this group already has';
  END IF;
  IF (q ->> 'covers_to')::integer < (q ->> 'people_count')::integer THEN
    RAISE EXCEPTION 'That would not cover the % people who hold an office or admin role now',
      q ->> 'people_count';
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
REVOKE ALL ON FUNCTION approve_extra_people(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION approve_extra_people(uuid, integer) TO authenticated;

-- ── The limit itself ─────────────────────────────────────────────────────
-- Refuses a change that would add one more counted person than the group
-- covers. Only when the platform switch is on and the group's plan has a
-- limit. Someone who already counts can be given another office freely.
CREATE FUNCTION enforce_people_limit() RETURNS trigger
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
      SELECT OLD.ended_at IS NULL AND rt.access_level = 'full' AND sd.slug <> 'expelled'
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
    RAISE EXCEPTION 'PEOPLE_LIMIT: This group''s plan covers % people who hold an office or an admin role, and this would make %. An admin of the group can approve more in Settings, under Subscription.',
      v_covers, v_people;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION enforce_people_limit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER group_memberships_people_limit
  AFTER INSERT OR UPDATE OF role_type_id, status_id, ended_at, person_id, group_id ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION enforce_people_limit();
CREATE TRIGGER position_assignments_people_limit
  AFTER INSERT OR UPDATE OF person_id, term_end, group_id ON position_assignments
  FOR EACH ROW EXECUTE FUNCTION enforce_people_limit();

-- ── The two starting add-on plans ────────────────────────────────────────
-- Placeholder prices. "Add-on group" becomes Oversight; Advisory is new.
UPDATE subscription_plans SET
  name = 'Oversight',
  description = 'For a group that oversees the chapter, such as a housing corporation: its own events, documents, polls and minutes, plus housing, issues, budget and a view of the chapter''s finances and members.',
  included_people = 15, extra_block_size = 10, extra_block_cents = 2000, sort_order = 11
WHERE name = 'Add-on group' AND applies_to = 'secondary';

INSERT INTO subscription_plans
  (name, description, applies_to, flat_price_cents, features, sort_order,
   included_people, extra_block_size, extra_block_cents)
VALUES
  ('Advisory', 'For a group that advises the chapter, such as an advisory board or an alumni chapter: its own events, documents, polls and minutes, and a limited view of the chapter.',
   'secondary', 2500, ARRAY['members', 'events', 'subgroups'], 10, 10, 10, 1000);

-- Kinds that advise go on Advisory; kinds that oversee stay on Oversight.
UPDATE group_kinds k SET plan_id = (SELECT id FROM subscription_plans WHERE name = 'Advisory' AND applies_to = 'secondary')
FROM org_relationship_types t
WHERE t.id = k.relationship_type_id AND t.slug <> 'oversees';

-- Groups already on the old add-on plan take its people terms.
UPDATE group_subscriptions s SET included_people = p.included_people,
       extra_block_size = p.extra_block_size, extra_block_cents = p.extra_block_cents,
       plan_name = p.name
FROM subscription_plans p WHERE p.id = s.plan_id AND p.included_people IS NOT NULL;

-- A new national's kinds: the plan follows the relationship.
CREATE OR REPLACE FUNCTION seed_group_kinds_plan(p_relationship_slug text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM subscription_plans
   WHERE applies_to = 'secondary' AND is_active
   ORDER BY (name = CASE WHEN p_relationship_slug = 'oversees' THEN 'Oversight' ELSE 'Advisory' END) DESC,
            sort_order, name
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION seed_group_kinds_plan(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION seed_group_kinds() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO group_kinds (parent_organization_id, slug, name, description, relationship_type_id, plan_id, sort_order)
  SELECT NEW.id, k.slug, k.name, k.description, t.id, seed_group_kinds_plan(k.relationship), k.ord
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
