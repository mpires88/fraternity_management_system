-- Oversight reaches the overseeing group's OFFICERS, not only its admins.
-- User decision 2026-12-18 ("house corp officers can see that information not
-- just the admins. Maybe this should be a setting to decide") — replaces
-- Phase 18 decision 3 (admins only).
--
-- Per relationship: `group_relationships.settings.audience`
--   absent / anything else → the overseeing group's admins AND current officers
--   'admins'               → its admins only
-- The overseeing group's admins set it (guard_group_relationship_write already
-- restricts settings changes to them). Oversight stays read-only: every policy
-- that calls get_my_overseen_group_ids() is a SELECT policy.

-- Groups where I hold a position right now (same "current" rule as
-- get_my_position_ids: not ended, or inside the handover period) and am still
-- a member.
CREATE OR REPLACE FUNCTION get_my_officer_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pa.group_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_group_ids())
$$;

REVOKE ALL ON FUNCTION get_my_officer_group_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_officer_group_ids() TO authenticated, service_role;

-- Same body as 20261212000004 apart from the parent-side test.
CREATE OR REPLACE FUNCTION get_my_overseen_group_ids(p_permission text DEFAULT NULL)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gr.child_group_id
  FROM group_relationships gr
  JOIN org_relationship_types rt ON rt.id = gr.relationship_type_id
  WHERE gr.status = 'active'
    AND (
      gr.parent_group_id IN (SELECT get_my_admin_group_ids())
      OR (
        gr.settings ->> 'audience' IS DISTINCT FROM 'admins'
        AND gr.parent_group_id IN (SELECT get_my_officer_group_ids())
      )
    )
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

COMMENT ON COLUMN group_relationships.settings IS 'permissions: {can_view_*: bool} overrides of the type defaults (can only narrow, except opt-in keys the type allows); audience: ''admins'' restricts the oversight view to the overseeing group''s admins (default: admins and current officers); proposed_by: parent|child (trigger-owned); terminology/governance/locked: overseer settings tier, same shape as parent_organizations.settings (Phase 18.6).';
