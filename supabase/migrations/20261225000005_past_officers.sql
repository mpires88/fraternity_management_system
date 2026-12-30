-- Phase 26.6b: entering officers of earlier semesters, so the history
-- page can reach back before the group used the site.
--
-- Who: the group's admins and platform admins. Platform admins are not
-- members of the group, so the writes go through the functions below
-- rather than the tables' own policies.
--
-- Safety: an officer assignment gives its holder powers while its
-- term_end is empty or ahead. These functions only ever write to a term
-- that has ended, with term_end set to the day after it ended, so a past
-- entry never gives anyone access today.

CREATE OR REPLACE FUNCTION can_edit_group_history(p_group_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_group_id IN (SELECT get_my_admin_group_ids()) OR is_platform_admin()
$$;
REVOKE ALL ON FUNCTION can_edit_group_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_edit_group_history(uuid) TO authenticated, service_role;

-- Finds or creates the term of one kind ("Fall") in one year, if it is over.
CREATE OR REPLACE FUNCTION add_past_term(p_group_id uuid, p_definition_id uuid, p_year integer)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d term_definitions%ROWTYPE;
  v_start date;
  v_end date;
  v_id uuid;
BEGIN
  IF NOT can_edit_group_history(p_group_id) THEN
    RAISE EXCEPTION 'Only admins can add to the history';
  END IF;
  SELECT * INTO d FROM term_definitions WHERE id = p_definition_id AND group_id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That kind of term is not one of this group''s';
  END IF;
  IF p_year IS NULL OR p_year < 1850 OR p_year > extract(year FROM group_today(p_group_id))::int THEN
    RAISE EXCEPTION 'Enter a year that has begun';
  END IF;

  SELECT id INTO v_id FROM terms
   WHERE group_id = p_group_id AND definition_id = p_definition_id AND year = p_year;
  IF FOUND THEN
    RETURN v_id;
  END IF;

  v_start := make_date(p_year, d.start_month, d.start_day);
  v_end := make_date(p_year, d.end_month, d.end_day);
  IF v_end < v_start THEN
    v_end := make_date(p_year + 1, d.end_month, d.end_day);  -- a term that runs over New Year
  END IF;
  IF v_end >= group_today(p_group_id) THEN
    RAISE EXCEPTION 'That term is not over yet. Set it up in Settings instead';
  END IF;

  INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status,
                     has_elections, has_budget, has_rollover, has_rush, officer_selection)
  VALUES (p_group_id, p_definition_id, d.name || ' ' || p_year, p_year, v_start, v_end, 'completed',
          coalesce(d.has_elections, true), coalesce(d.has_budget, true),
          coalesce(d.has_rollover, true), coalesce(d.has_rush, false),
          coalesce(d.officer_selection, 'elected'))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION add_past_term(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION add_past_term(uuid, uuid, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION add_past_officer(
  p_group_id uuid, p_term_id uuid, p_position_id uuid, p_person_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t terms%ROWTYPE;
  v_id uuid;
BEGIN
  IF NOT can_edit_group_history(p_group_id) THEN
    RAISE EXCEPTION 'Only admins can add to the history';
  END IF;
  SELECT * INTO t FROM terms WHERE id = p_term_id AND group_id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That term is not one of this group''s';
  END IF;
  IF t.ends_on >= group_today(p_group_id) THEN
    RAISE EXCEPTION 'That term is not over yet. Change its officers in Settings';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM positions WHERE id = p_position_id AND group_id = p_group_id) THEN
    RAISE EXCEPTION 'That office is not one of this group''s';
  END IF;
  -- any membership counts, past or present: most past officers are alumni now
  IF NOT EXISTS (
    SELECT 1 FROM group_memberships WHERE person_id = p_person_id AND group_id = p_group_id
  ) THEN
    RAISE EXCEPTION 'That person is not on this group''s roster';
  END IF;
  IF EXISTS (
    SELECT 1 FROM position_assignments
    WHERE term_id = p_term_id AND position_id = p_position_id AND person_id = p_person_id
  ) THEN
    RAISE EXCEPTION 'They are already listed for that office in that term';
  END IF;

  INSERT INTO position_assignments
    (position_id, person_id, group_id, term_id, term_start, term_end, assigned_by)
  VALUES
    (p_position_id, p_person_id, p_group_id, p_term_id, t.starts_on, t.ends_on + 1,
     get_my_person_id())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION add_past_officer(uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION add_past_officer(uuid, uuid, uuid, uuid) TO authenticated, service_role;

-- Takes an entry back out. Only in a term that is over, and only once the
-- holder's access has ended, so this is never a way to remove a sitting officer.
CREATE OR REPLACE FUNCTION remove_past_officer(p_assignment_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a position_assignments%ROWTYPE;
BEGIN
  SELECT * INTO a FROM position_assignments WHERE id = p_assignment_id;
  IF NOT FOUND OR NOT can_edit_group_history(a.group_id) THEN
    RAISE EXCEPTION 'Only admins can change the history';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM terms t WHERE t.id = a.term_id AND t.ends_on < group_today(a.group_id)
  ) OR a.term_end IS NULL OR a.term_end > group_today(a.group_id) THEN
    RAISE EXCEPTION 'This officer is still in office. Change it in Settings';
  END IF;
  DELETE FROM position_assignments WHERE id = p_assignment_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION remove_past_officer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION remove_past_officer(uuid) TO authenticated, service_role;
