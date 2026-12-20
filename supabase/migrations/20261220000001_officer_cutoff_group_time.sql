-- Officer access ends at the group's own midnight. User decision 2026-12-19.
--
-- `position_assignments.term_end` is the first day WITHOUT access. The
-- helpers compared it with CURRENT_DATE — the database's UTC date — while the
-- app counts days in the chapter's time zone, so for an Eastern chapter
-- access switched off at 7 or 8 PM the evening before. "Today" is now the
-- date in the group's `general.time_zone` setting (groups.settings; the
-- group's own value — no tier above sets it), falling back to the app's
-- default zone (DEFAULT_TIME_ZONE in lib/utils/dates.ts) when unset or not a
-- zone this server knows.

CREATE OR REPLACE FUNCTION group_today(p_group_id uuid)
RETURNS date
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_zone text;
BEGIN
  SELECT settings -> 'general' ->> 'time_zone' INTO v_zone FROM groups WHERE id = p_group_id;
  IF v_zone IS NULL OR v_zone = '' THEN
    RETURN (now() AT TIME ZONE 'America/New_York')::date;
  END IF;
  BEGIN
    RETURN (now() AT TIME ZONE v_zone)::date;
  EXCEPTION WHEN OTHERS THEN
    RETURN (now() AT TIME ZONE 'America/New_York')::date;
  END;
END $$;

REVOKE ALL ON FUNCTION group_today(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION group_today(uuid) TO authenticated, service_role;

-- Same bodies as 20261219000002 / 20261219000004 apart from the date test.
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
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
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
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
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
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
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
  WHERE sd.slug = 'alumni_brother'
    AND gm.ended_at IS NULL
    AND gm.group_id IN (SELECT get_my_overseen_group_ids('can_view_alumni'))
  UNION
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership'))
$$;
