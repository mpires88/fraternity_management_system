-- Phase 24.2: the chapter's open link for people it cannot reach by a
-- stored email (mostly alumni).
--
-- A group's admins turn on one shared link and post it where alumni will
-- see it. Whoever opens it fills in a short form: who they are, an email
-- they use now, and whatever they remember (old emails, member number,
-- graduation year...). The request waits for a group admin, who either
-- links it to an existing roster profile that has never been signed in to
-- (which makes an invite link addressed to the email given) or declines
-- it. Nothing is linked without that approval, and a request never makes
-- a new profile.
--
-- The form is filled in by someone with no account, so it is written with
-- the service role from a server action; the person is told only that an
-- officer will review it.

CREATE TABLE group_join_links (
  group_id    uuid PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  token       uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  enabled     boolean NOT NULL DEFAULT true,
  updated_by  uuid REFERENCES persons(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE group_join_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY group_join_links_select ON group_join_links
  FOR SELECT TO authenticated USING (group_id IN (SELECT get_my_admin_group_ids()));
REVOKE ALL ON group_join_links FROM anon, authenticated;
GRANT SELECT ON group_join_links TO authenticated;

CREATE TABLE join_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id          uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  email             text NOT NULL CHECK (length(email) <= 254),
  full_name         text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 120),
  name_in_school    text CHECK (length(name_in_school) <= 120),
  grad_year         integer CHECK (grad_year BETWEEN 1900 AND 2100),
  old_school_email  text CHECK (length(old_school_email) <= 254),
  old_personal_email text CHECK (length(old_personal_email) <= 254),
  phone             text CHECK (length(phone) <= 40),
  member_number     text CHECK (length(member_number) <= 40),
  initiation_year   integer CHECK (initiation_year BETWEEN 1900 AND 2100),
  big_name          text CHECK (length(big_name) <= 120),
  note              text CHECK (length(note) <= 1000),
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'linked', 'declined')),
  matched_person_id uuid REFERENCES persons(id),
  decided_by        uuid REFERENCES persons(id),
  decided_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_join_requests_group ON join_requests (group_id, status, created_at DESC);
ALTER TABLE join_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY join_requests_select ON join_requests
  FOR SELECT TO authenticated USING (group_id IN (SELECT get_my_admin_group_ids()));
REVOKE ALL ON join_requests FROM anon, authenticated;
GRANT SELECT ON join_requests TO authenticated;

-- ── The link, for the group's admins ────────────────────────────────────────

-- p_action: 'on' (make it if there is none), 'off', 'new' (replace the address).
CREATE OR REPLACE FUNCTION set_join_link(p_group_id uuid, p_action text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid;
  v_row group_join_links;
BEGIN
  IF p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can change the join link' USING ERRCODE = '42501';
  END IF;
  IF p_action NOT IN ('on', 'off', 'new') THEN
    RAISE EXCEPTION 'Unknown action' USING ERRCODE = 'P0001';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  INSERT INTO group_join_links (group_id, enabled, updated_by)
  VALUES (p_group_id, p_action <> 'off', v_me)
  ON CONFLICT (group_id) DO UPDATE
    SET enabled = (p_action <> 'off'),
        token = CASE WHEN p_action = 'new' THEN gen_random_uuid() ELSE group_join_links.token END,
        updated_by = v_me, updated_at = now()
  RETURNING * INTO v_row;
  RETURN jsonb_build_object('token', v_row.token, 'enabled', v_row.enabled);
END $$;
REVOKE ALL ON FUNCTION set_join_link(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION set_join_link(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION set_join_link(uuid, text) TO authenticated;

-- ── The public form (service role only) ─────────────────────────────────────

-- Who the link is for, so the form can say so; NULL for a link that is off
-- or unknown.
CREATE OR REPLACE FUNCTION get_join_link_info(p_token uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
           'group_name', g.name, 'is_primary', coalesce(g.is_primary, false),
           'org_name', o.name, 'legal_name', o.legal_name, 'parent_name', po.name,
           'primary_group_name', (SELECT pg.name FROM groups pg
                                  WHERE pg.organization_id = o.id AND pg.is_primary LIMIT 1))
  FROM group_join_links l
  JOIN groups g ON g.id = l.group_id
  JOIN organizations o ON o.id = g.organization_id
  LEFT JOIN parent_organizations po ON po.id = o.parent_organization_id
  WHERE l.token = p_token AND l.enabled
$$;
REVOKE ALL ON FUNCTION get_join_link_info(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_join_link_info(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION get_join_link_info(uuid) TO service_role;

-- Files a request. Returns 'ok', or why not: 'closed' (link off or unknown),
-- 'busy' (too many today), 'invalid'. A second request from the same email
-- while one is waiting replaces nothing and still answers 'ok', so the form
-- gives nothing away.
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
    RETURN 'ok';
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
REVOKE ALL ON FUNCTION submit_join_request(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION submit_join_request(uuid, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION submit_join_request(uuid, jsonb) TO service_role;

-- ── Deciding, for the group's admins ────────────────────────────────────────

-- 'link': tie the request to a roster profile that has never been signed in
-- to, and return an invite link token addressed to the email they gave.
-- 'decline': close it. Either way only a waiting request can be decided.
CREATE OR REPLACE FUNCTION decide_join_request(p_request_id uuid, p_action text, p_person_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req join_requests;
  v_me uuid;
  v_token uuid;
BEGIN
  SELECT * INTO v_req FROM join_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL OR v_req.group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can decide a request to join' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_me FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'This request has already been decided' USING ERRCODE = 'P0001';
  END IF;
  IF p_action = 'decline' THEN
    UPDATE join_requests SET status = 'declined', decided_by = v_me, decided_at = now()
    WHERE id = p_request_id;
    RETURN NULL;
  ELSIF p_action <> 'link' OR p_person_id IS NULL THEN
    RAISE EXCEPTION 'Choose the profile to link' USING ERRCODE = 'P0001';
  END IF;
  -- Makes the invite (and checks the person is in this group and has never
  -- signed in).
  v_token := issue_member_invite(v_req.group_id, p_person_id, v_req.email);
  UPDATE join_requests
  SET status = 'linked', matched_person_id = p_person_id, decided_by = v_me, decided_at = now()
  WHERE id = p_request_id;
  RETURN v_token;
END $$;
REVOKE ALL ON FUNCTION decide_join_request(uuid, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION decide_join_request(uuid, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION decide_join_request(uuid, text, uuid) TO authenticated;
