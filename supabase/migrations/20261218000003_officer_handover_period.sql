-- Officer handover period. APPROVED by the user 2026-12-18 (handover window,
-- 14-day default, full access for the outgoing officer).
--
-- Term rollover now ends an outgoing assignment N days ahead
-- (`general.handover_days`) instead of today, so the outgoing officer overlaps
-- with the incoming one. "Holds the position now" therefore becomes: no end
-- date, OR an end date still ahead. `term_end` is the first day WITHOUT access.
-- CURRENT_DATE is the database's (UTC) date; the app counts the days in
-- chapter time, so the last day can run a few hours over or under.
--
-- Same bodies as 20261218000002 apart from the term_end test.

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
    AND pa.group_id IN (SELECT get_my_group_ids())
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
    AND pa.group_id IN (SELECT get_my_group_ids())
$$;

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
  WHERE (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership'))
$$;
