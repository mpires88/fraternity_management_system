-- Phase 28.7: a plan hides the features it does not include.
--
-- Behind a platform switch, off to start (like overdue payments and the
-- limit on people). When it is on, a group on a plan sees only the plan's
-- features among those it has switched on. A complimentary group, or one
-- with no plan, is not held back. The group's own on/off choices are kept
-- as they are, so moving to a bigger plan brings everything back.
--
-- This hides screens. It is not a second layer of data security: the
-- access rules on each table are unchanged.

ALTER TABLE platform_settings
  ADD COLUMN plan_features_enabled boolean NOT NULL DEFAULT false;

-- The feature keys a group's plan allows, or NULL for "not held back".
-- For the group's own people and platform admins; anyone else gets NULL.
CREATE FUNCTION group_plan_features(p_group_id uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v text[];
BEGIN
  IF (SELECT plan_features_enabled FROM platform_settings LIMIT 1) IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_group_ids())) THEN
    RETURN NULL;
  END IF;
  SELECT s.features INTO v FROM group_subscriptions s
   WHERE s.group_id = p_group_id AND s.plan_name IS NOT NULL AND s.status <> 'complimentary';
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION group_plan_features(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION group_plan_features(uuid) TO authenticated;
