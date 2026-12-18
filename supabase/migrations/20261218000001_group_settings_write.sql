-- Group settings could never be saved by an end user. APPROVED by the user
-- 2026-12-18. Not harness-tested (no local Postgres); checked on the live
-- database as the test personas. Found by the Phase 19 browser pass: the
-- chapter time-zone card failed with
--   infinite recursion detected in policy for relation "groups"
--
-- Two separate problems, both from the v3 migration (20260405000001):
--
-- 1. Recursion. groups_update reads organization_admins; its SELECT policy
--    reads groups again. Postgres rejects every end-user UPDATE (and DELETE /
--    INSERT) on groups before looking at a single row.
--
-- 2. Wrong boundary. Even without the recursion, groups_update admits only
--    organization_admins. On 2026-12-18 that table held ONE row: the
--    public-password test persona admin@test.com on the REAL organization
--    (epsilon-theta), granted 2026-04-06 — and no row for any real person or
--    for the test organization. So the app's gate (access_level = 'full' in
--    the group, see admin/page.tsx) and the database's gate disagree: real
--    officers would get "admin access required", and the test persona would
--    be able to rewrite the real chapter's group rows over REST.
--
-- That row (id 2431f47d-d8f3-4c88-9c51-395ae4050e5a) was deleted with the
-- service role on 2026-12-18, before this migration was pushed; the table is
-- empty. Never grant an organization_admins row to a test persona.

-- ── 1. Break the recursion ──────────────────────────────────────────────────
-- Same rows as before (admins of organizations I have an active, non-expelled
-- membership in), via the SECURITY DEFINER helper instead of a groups subquery.
DROP POLICY IF EXISTS organization_admins_select ON organization_admins;
CREATE POLICY organization_admins_select ON organization_admins FOR SELECT
USING (organization_id IN (SELECT get_my_organization_ids()));

-- ── 2. Let the group's own full-access admins edit it ───────────────────────
-- Matches the app gate. Organization admins keep their access. Explicit
-- WITH CHECK (CLAUDE.md recurring finding #2).
DROP POLICY IF EXISTS groups_update ON groups;
CREATE POLICY groups_update ON groups FOR UPDATE
USING (
  id IN (SELECT get_my_admin_group_ids())
  OR organization_id IN (
    SELECT organization_id FROM organization_admins
    WHERE person_id = (SELECT get_my_person_id())
  )
)
WITH CHECK (
  id IN (SELECT get_my_admin_group_ids())
  OR organization_id IN (
    SELECT organization_id FROM organization_admins
    WHERE person_id = (SELECT get_my_person_id())
  )
);

-- A group admin may change settings, terminology, features and the name — not
-- what the group IS or where it hangs. Service role and migrations
-- (auth.uid() IS NULL) are exempt, as in guard_person_write().
CREATE OR REPLACE FUNCTION guard_group_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_platform_admin() AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
    OR NEW.group_type IS DISTINCT FROM OLD.group_type
    OR NEW.is_primary IS DISTINCT FROM OLD.is_primary
    OR NEW.slug IS DISTINCT FROM OLD.slug
  ) THEN
    RAISE EXCEPTION 'A group''s identity cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS groups_guard ON groups;
CREATE TRIGGER groups_guard
  BEFORE UPDATE ON groups
  FOR EACH ROW EXECUTE FUNCTION guard_group_write();
