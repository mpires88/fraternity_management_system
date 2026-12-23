-- Phase 24.3: tell the group's admins when a request to join arrives.
-- The app sends the notification, so it needs to know which group a link
-- belongs to and whether a request was new:
--   * get_join_link_info also returns the group's id (service role only;
--     the page shows the visitor the names and nothing else);
--   * submit_join_request answers 'again' instead of 'ok' when the same
--     email already has a request waiting, so admins are told once. The
--     visitor sees the same thanks either way.

CREATE OR REPLACE FUNCTION get_join_link_info(p_token uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
           'group_id', g.id, 'group_name', g.name, 'is_primary', coalesce(g.is_primary, false),
           'org_name', o.name, 'legal_name', o.legal_name, 'parent_name', po.name,
           'primary_group_name', (SELECT pg.name FROM groups pg
                                  WHERE pg.organization_id = o.id AND pg.is_primary LIMIT 1))
  FROM group_join_links l
  JOIN groups g ON g.id = l.group_id
  JOIN organizations o ON o.id = g.organization_id
  LEFT JOIN parent_organizations po ON po.id = o.parent_organization_id
  WHERE l.token = p_token AND l.enabled
$$;

CREATE OR REPLACE FUNCTION submit_join_request(p_token uuid, p jsonb)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
  v_email text := lower(btrim(coalesce(p ->> 'email', '')));
  v_name text := btrim(coalesce(p ->> 'full_name', ''));
  t text;
BEGIN
  SELECT group_id INTO v_group FROM group_join_links WHERE token = p_token AND enabled;
  IF v_group IS NULL THEN RETURN 'closed'; END IF;
  IF length(v_name) NOT BETWEEN 2 AND 120
     OR length(v_email) > 254 OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM join_requests
             WHERE group_id = v_group AND email = v_email AND status = 'pending') THEN
    RETURN 'again';
  END IF;
  IF (SELECT count(*) FROM join_requests
      WHERE group_id = v_group AND created_at > now() - interval '1 day') >= 30 THEN
    RETURN 'busy';
  END IF;
  BEGIN
    INSERT INTO join_requests (group_id, email, full_name, name_in_school, grad_year,
      old_school_email, old_personal_email, phone, member_number, initiation_year, big_name, note)
    VALUES (v_group, v_email, v_name,
      nullif(btrim(p ->> 'name_in_school'), ''),
      nullif(p ->> 'grad_year', '')::integer,
      nullif(lower(btrim(p ->> 'old_school_email')), ''),
      nullif(lower(btrim(p ->> 'old_personal_email')), ''),
      nullif(btrim(p ->> 'phone'), ''),
      nullif(btrim(p ->> 'member_number'), ''),
      nullif(p ->> 'initiation_year', '')::integer,
      nullif(btrim(p ->> 'big_name'), ''),
      nullif(btrim(p ->> 'note'), ''));
  EXCEPTION WHEN check_violation OR invalid_text_representation OR numeric_value_out_of_range THEN
    GET STACKED DIAGNOSTICS t = MESSAGE_TEXT;
    RETURN 'invalid';
  END;
  RETURN 'ok';
END $$;
