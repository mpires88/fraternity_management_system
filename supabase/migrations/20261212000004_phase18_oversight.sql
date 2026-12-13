-- Phase 18 — group oversight (18.1 hardening, 18.2 helper, 18.3 read widening,
-- and the one column 18.6 needs). PROPOSED: proven only in test/rls-local.
--
-- Decisions this encodes (user, 2026-12-10):
--   * Oversight visibility goes to the overseeing group's ADMINS only.
--   * Requirement progress is opt-in per relationship (can_view_requirements).
--   * A `supports` group (the Alumni Chapter) may see alumni-status members
--     only (can_view_alumni) — for event invitations.
--   * Everything granted here is read-only. No write path is widened.

-- ── Schema: per-relationship settings (permission overrides now, locks in 18.6)
ALTER TABLE group_relationships
  ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN group_relationships.settings IS
  'permissions: {can_view_*: bool} overrides of the type defaults (can only '
  'narrow, except opt-in keys the type allows); proposed_by: parent|child '
  '(trigger-owned); terminology/governance/locked: overseer settings tier, '
  'same shape as parent_organizations.settings (Phase 18.6).';

-- Rows that predate the guard trigger were all created from the overseeing
-- side (seeded by provisioning); record that so pending ones can be accepted.
UPDATE group_relationships
   SET settings = settings || '{"proposed_by": "parent"}'::jsonb
 WHERE settings ->> 'proposed_by' IS NULL;

-- New visibility flags. A type flag is the CEILING for every relationship of
-- that type; see get_my_overseen_group_ids for how overrides apply.
UPDATE org_relationship_types
   SET default_permissions = default_permissions
       || jsonb_build_object('can_view_requirements', slug IN ('oversees', 'governs'))
       || jsonb_build_object('can_view_alumni', slug IN ('oversees', 'governs', 'advises', 'supports'));

-- ── 18.2 helper ─────────────────────────────────────────────────────────────
-- Child groups I may look into: reachable from a group I am a full-access
-- admin of, through an ACTIVE relationship whose effective permission is on.
--   effective = type allows it
--               AND (opt-in key ? relationship switched it on
--                              : relationship has not switched it off)
-- p_permission NULL = any active relationship (enough to see the group exists).
CREATE OR REPLACE FUNCTION get_my_overseen_group_ids(p_permission text DEFAULT NULL)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gr.child_group_id
  FROM group_relationships gr
  JOIN org_relationship_types rt ON rt.id = gr.relationship_type_id
  WHERE gr.status = 'active'
    AND gr.parent_group_id IN (SELECT get_my_admin_group_ids())
    AND (
      p_permission IS NULL
      OR (
        rt.default_permissions ->> p_permission = 'true'
        AND CASE
          WHEN p_permission IN ('can_view_requirements')
            THEN gr.settings -> 'permissions' ->> p_permission = 'true'
          ELSE gr.settings -> 'permissions' ->> p_permission IS DISTINCT FROM 'false'
        END
      )
    )
$$;

-- People I may see through oversight: the roster of can_view_members groups,
-- alumni-status members of can_view_alumni groups, and current officers of
-- can_view_leadership groups. SECURITY DEFINER so the persons policy never
-- queries group_memberships under the caller's RLS.
CREATE OR REPLACE FUNCTION get_my_overseen_person_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gm.person_id
  FROM group_memberships gm
  WHERE gm.group_id IN (SELECT get_my_overseen_group_ids('can_view_members'))
  UNION
  SELECT gm.person_id
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE sd.slug = 'alumni'
    AND gm.ended_at IS NULL
    AND gm.group_id IN (SELECT get_my_overseen_group_ids('can_view_alumni'))
  UNION
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE pa.term_end IS NULL
    AND pa.group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership'))
$$;

REVOKE ALL ON FUNCTION get_my_overseen_group_ids(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_my_overseen_person_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_my_overseen_group_ids(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_my_overseen_person_ids() TO authenticated, service_role;

-- ── 18.1 relationship write hardening ───────────────────────────────────────
-- Before: any MEMBER of either group could insert, update or delete an edge.
-- After:  only full-access admins of a side; an edge is active only once BOTH
--         sides agreed; only the parent side can dissolve oversees/governs or
--         change settings; identity columns are frozen.

CREATE OR REPLACE FUNCTION is_relationship_superuser(p_child_group_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NULL            -- service role / migrations: no end user
      OR is_platform_admin()
      OR EXISTS (
        SELECT 1 FROM organization_admins oa
        JOIN groups g ON g.organization_id = oa.organization_id
        WHERE g.id = p_child_group_id
          AND oa.person_id = (SELECT get_my_person_id())
      )
$$;

DROP POLICY IF EXISTS group_relationships_insert ON group_relationships;
DROP POLICY IF EXISTS group_relationships_update ON group_relationships;
DROP POLICY IF EXISTS group_relationships_delete ON group_relationships;

CREATE POLICY group_relationships_insert ON group_relationships FOR INSERT
WITH CHECK (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR child_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
);

CREATE POLICY group_relationships_update ON group_relationships FOR UPDATE
USING (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR child_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
)
WITH CHECK (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR child_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
);

-- Delete: the parent side always; the child side only for a link that is not
-- an active oversees/governs edge (a chapter cannot remove its own overseer).
CREATE POLICY group_relationships_delete ON group_relationships FOR DELETE
USING (
  parent_group_id IN (SELECT get_my_admin_group_ids())
  OR is_relationship_superuser(child_group_id)
  OR (
    child_group_id IN (SELECT get_my_admin_group_ids())
    AND NOT (
      status = 'active'
      AND relationship_type_id IN (
        SELECT id FROM org_relationship_types WHERE slug IN ('oversees', 'governs')
      )
    )
  )
);

CREATE OR REPLACE FUNCTION guard_group_relationship_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_super boolean := is_relationship_superuser(NEW.child_group_id);
  v_parent_admin boolean := NEW.parent_group_id IN (SELECT get_my_admin_group_ids());
  v_child_admin boolean := NEW.child_group_id IN (SELECT get_my_admin_group_ids());
  v_strong boolean;
BEGIN
  IF v_super THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.created_by := (SELECT get_my_person_id());
    NEW.settings := jsonb_build_object(
      'proposed_by', CASE WHEN v_parent_admin THEN 'parent' ELSE 'child' END
    );
    -- One person running both groups has both consents; otherwise the edge
    -- waits for the other side.
    IF NOT (v_parent_admin AND v_child_admin) THEN
      NEW.status := 'pending';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.parent_group_id IS DISTINCT FROM OLD.parent_group_id
     OR NEW.child_group_id IS DISTINCT FROM OLD.child_group_id
     OR NEW.relationship_type_id IS DISTINCT FROM OLD.relationship_type_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.settings ->> 'proposed_by' IS DISTINCT FROM OLD.settings ->> 'proposed_by' THEN
    RAISE EXCEPTION 'A relationship''s groups and type cannot be changed — remove it and create a new one'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.settings IS DISTINCT FROM OLD.settings AND v_parent_admin IS NOT TRUE THEN
    RAISE EXCEPTION 'Only the overseeing group''s admins can change relationship settings'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT slug IN ('oversees', 'governs') INTO v_strong
      FROM org_relationship_types WHERE id = OLD.relationship_type_id;

    IF NEW.status = 'active' THEN
      -- Accepting: must come from the side that did NOT propose it.
      -- (IS NOT TRUE: a missing proposed_by must fail closed, not pass as NULL.)
      IF (
        (v_parent_admin AND v_child_admin)
        OR (OLD.settings ->> 'proposed_by' = 'parent' AND v_child_admin)
        OR (OLD.settings ->> 'proposed_by' = 'child' AND v_parent_admin)
      ) IS NOT TRUE THEN
        RAISE EXCEPTION 'The other group''s admins must accept this relationship'
          USING ERRCODE = '42501';
      END IF;
    ELSIF OLD.status = 'active' AND v_strong AND v_parent_admin IS NOT TRUE THEN
      RAISE EXCEPTION 'Only the overseeing group''s admins can end this relationship'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS group_relationships_guard ON group_relationships;
CREATE TRIGGER group_relationships_guard
  BEFORE INSERT OR UPDATE ON group_relationships
  FOR EACH ROW EXECUTE FUNCTION guard_group_relationship_write();

-- ── 18.3 read-only widening ─────────────────────────────────────────────────
-- Added as separate permissive SELECT policies so the existing member-facing
-- policies are untouched. No INSERT/UPDATE/DELETE policy changes below.

-- The group itself and its lookup rows (needed to render anything).
CREATE POLICY groups_oversight_select ON groups FOR SELECT
USING (id IN (SELECT get_my_overseen_group_ids()));
CREATE POLICY role_types_oversight_select ON role_types FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids()));
CREATE POLICY status_definitions_oversight_select ON status_definitions FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids()));
CREATE POLICY terms_oversight_select ON terms FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids()));

-- Roster (can_view_members) / alumni only (can_view_alumni).
CREATE POLICY group_memberships_oversight_select ON group_memberships FOR SELECT
USING (
  group_id IN (SELECT get_my_overseen_group_ids('can_view_members'))
  OR (
    ended_at IS NULL
    AND group_id IN (SELECT get_my_overseen_group_ids('can_view_alumni'))
    AND status_id IN (SELECT id FROM status_definitions WHERE slug = 'alumni')
  )
);
-- Names and contact fields. person_sensitive_details is deliberately NOT widened.
CREATE POLICY persons_oversight_select ON persons FOR SELECT
USING (id IN (SELECT get_my_overseen_person_ids()));

-- Officers (can_view_leadership).
CREATE POLICY positions_oversight_select ON positions FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership')));
CREATE POLICY position_assignments_oversight_select ON position_assignments FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership')));

-- Housing contracts and who has signed (can_view_housing); other documents
-- (can_view_documents).
CREATE POLICY documents_oversight_select ON documents FOR SELECT
USING (
  (kind = 'contract' AND group_id IN (SELECT get_my_overseen_group_ids('can_view_housing')))
  OR (kind <> 'contract' AND group_id IN (SELECT get_my_overseen_group_ids('can_view_documents')))
);
CREATE POLICY document_packages_oversight_select ON document_packages FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids('can_view_housing')));
CREATE POLICY document_signatures_oversight_select ON document_signatures FOR SELECT
USING (
  package_id IN (
    SELECT id FROM document_packages
    WHERE group_id IN (SELECT get_my_overseen_group_ids('can_view_housing'))
  )
);

-- Requirement progress (can_view_requirements — off until the overseeing
-- group's admins switch it on for that relationship).
CREATE POLICY requirements_oversight_select ON requirements FOR SELECT
USING (group_id IN (SELECT get_my_overseen_group_ids('can_view_requirements')));
CREATE POLICY requirement_assignments_oversight_select ON requirement_assignments FOR SELECT
USING (
  requirement_id IN (
    SELECT id FROM requirements
    WHERE group_id IN (SELECT get_my_overseen_group_ids('can_view_requirements'))
  )
);
