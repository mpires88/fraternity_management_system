-- Which groups are related is decided by platform admins only. User decision
-- 2026-12-19 (replaces the propose / accept flow of 20261212000004): a
-- group's national, its school and its advisory relationships are structural
-- — neither the group's own admins nor the overseeing group's may change
-- them.
--
-- National and school need nothing here: they are columns of `organizations`
-- (`parent_organization_id`, `university_id`), and the only write policy on
-- that table (`organizations_admin_all`) already admits platform admins alone.
--
-- Relationships (`group_relationships`):
--   * create, delete, start or end (any `status` change): platform admins, the
--     service role and migrations only. `provision_advisory_group` runs as a
--     platform admin, so setup keeps working.
--   * `settings` (the overseer's permissions, audience and settings tier):
--     still the overseeing (parent) group's admins — that is configuration of
--     an existing relationship, not a change to who is related.

-- No organization-admin branch any more: `organization_admins` is empty and
-- must not become a side door to structure.
CREATE OR REPLACE FUNCTION is_relationship_superuser(p_child_group_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NULL            -- service role / migrations: no end user
      OR is_platform_admin()
$$;

DROP POLICY IF EXISTS group_relationships_insert ON group_relationships;
CREATE POLICY group_relationships_insert ON group_relationships FOR INSERT
WITH CHECK (is_relationship_superuser(child_group_id));

DROP POLICY IF EXISTS group_relationships_delete ON group_relationships;
CREATE POLICY group_relationships_delete ON group_relationships FOR DELETE
USING (is_relationship_superuser(child_group_id));

-- The child side has nothing left to update (it could only accept or end).
DROP POLICY IF EXISTS group_relationships_update ON group_relationships;
CREATE POLICY group_relationships_update ON group_relationships FOR UPDATE
USING (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
)
WITH CHECK (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
);

CREATE OR REPLACE FUNCTION guard_group_relationship_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF is_relationship_superuser(NEW.child_group_id) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Only platform admins can relate one group to another'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.parent_group_id IS DISTINCT FROM OLD.parent_group_id
     OR NEW.child_group_id IS DISTINCT FROM OLD.child_group_id
     OR NEW.relationship_type_id IS DISTINCT FROM OLD.relationship_type_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.settings ->> 'proposed_by' IS DISTINCT FROM OLD.settings ->> 'proposed_by' THEN
    RAISE EXCEPTION 'A relationship''s groups and type cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only platform admins can start or end a relationship between groups'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.settings IS DISTINCT FROM OLD.settings
     AND NEW.parent_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only the overseeing group''s admins can change relationship settings'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

-- A platform admin is usually in neither group, and UPDATE / DELETE act only
-- on rows the SELECT policies show: without this they could create a
-- relationship but never end or remove one (found by the offline tests).
-- Same shape as organizations_platform_admin_select.
DROP POLICY IF EXISTS group_relationships_platform_admin_select ON group_relationships;
CREATE POLICY group_relationships_platform_admin_select ON group_relationships FOR SELECT
USING (is_platform_admin());
