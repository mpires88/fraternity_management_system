-- Adding or removing a group is a platform admin's call. User decision
-- 2026-12-19 (structure belongs to platform admins).
--
-- groups_insert / groups_delete / groups_update still read
-- `organization_admins`, a table that is empty and must stay out of access
-- decisions (see 20261218000001 and 20261219000003). In practice groups are
-- only created by the provision_* functions, which run as the owner; the
-- policies now say the same thing in plain terms.
--
-- UPDATE: the group's own full-access admins (settings, features, name —
-- guard_group_write() freezes the identity columns for them) and platform
-- admins.

DROP POLICY IF EXISTS groups_insert ON groups;
CREATE POLICY groups_insert ON groups FOR INSERT
WITH CHECK (is_platform_admin());

DROP POLICY IF EXISTS groups_delete ON groups;
CREATE POLICY groups_delete ON groups FOR DELETE
USING (is_platform_admin());

DROP POLICY IF EXISTS groups_update ON groups;
CREATE POLICY groups_update ON groups FOR UPDATE
USING (id IN (SELECT get_my_admin_group_ids()) OR is_platform_admin())
WITH CHECK (id IN (SELECT get_my_admin_group_ids()) OR is_platform_admin());
