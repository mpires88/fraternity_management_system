-- A position gives officer access only while the holder's standing allows
-- holding office. User decision 2026-12-19: a member whose status in the group
-- is alumni gets no officer access from a position there, even if the
-- assignment was never ended (late rollover).
--
-- Expressed through the status's own flag, never a status name or a group
-- type: `status_definitions.override_can_hold_office = false` (today: alumni
-- brother, candidate, away, probated, suspended, alumni suspended, expelled).
-- NULL or true = the status does not restrict it. With several active
-- memberships in the group, one that allows office is enough — the same
-- "most permissive role, restricted by status" rule as
-- lib/utils/permissions.ts.
--
-- Full-access admins are untouched: their access comes from the role
-- (get_my_admin_group_ids), not from a position.

-- Groups where I am a current member in a standing that may hold office.
CREATE OR REPLACE FUNCTION get_my_office_eligible_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gm.group_id
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE gm.person_id = (SELECT get_my_person_id())
    AND sd.slug != 'expelled'
    AND gm.ended_at IS NULL
    AND sd.override_can_hold_office IS NOT FALSE
$$;

REVOKE ALL ON FUNCTION get_my_office_eligible_group_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_office_eligible_group_ids() TO authenticated, service_role;

-- The three "what my positions give me" helpers: same bodies as
-- 20261218000003 / 20261218000004 apart from the membership test.
CREATE OR REPLACE FUNCTION get_my_module_admin_group_ids(p_module text)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT group_id FROM get_my_admin_group_ids() AS group_id
  UNION
  SELECT pa.group_id
  FROM position_assignments pa
  JOIN positions p ON p.id = pa.position_id
  JOIN system_position_roles spr ON spr.id = p.system_role_id
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
    AND (
      (p_module = 'rush' AND spr.is_rush_chair IS TRUE)
      OR (p_module = 'treasurer' AND spr.is_treasurer IS TRUE)
      OR (p_module = 'house_manager' AND spr.is_house_manager IS TRUE)
    )
$$;

CREATE OR REPLACE FUNCTION get_my_position_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pa.position_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
$$;

CREATE OR REPLACE FUNCTION get_my_officer_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pa.group_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
$$;
