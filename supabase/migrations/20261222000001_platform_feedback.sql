-- Phase 22.1: feedback from users to the platform admin.
-- Any signed-in member can send a note (an idea, something that feels
-- wrong, a bug) from any page. It is one-way: only platform admins read
-- it, track its status and keep notes. Chapter admins do not see it, and
-- the sender is not shown a status.

CREATE TABLE IF NOT EXISTS platform_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES persons(id),
  -- the group whose pages the sender was on; kept if the group goes
  group_id uuid REFERENCES groups(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('idea', 'friction', 'bug')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 4000),
  -- the page it was sent from, e.g. /sn-mit/chapter/events
  page_path text CHECK (page_path IS NULL OR char_length(page_path) <= 500),
  -- the sender's roles in that group when it was sent
  roles text[] NOT NULL DEFAULT '{}',
  user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 400),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'planned', 'in_progress', 'done', 'wont_do')),
  admin_notes text CHECK (admin_notes IS NULL OR char_length(admin_notes) <= 4000),
  status_changed_at timestamptz,
  status_changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS platform_feedback_status_idx ON platform_feedback (status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_feedback_person_idx ON platform_feedback (person_id, created_at DESC);

-- Platform admins read; nobody writes the table directly (the functions
-- below do), so there are no insert, update or delete policies.
ALTER TABLE platform_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS platform_feedback_select ON platform_feedback;
CREATE POLICY platform_feedback_select ON platform_feedback
  FOR SELECT TO authenticated USING ((SELECT is_platform_admin()));
REVOKE ALL ON platform_feedback FROM anon, authenticated;
GRANT SELECT ON platform_feedback TO authenticated;

-- Send a note. The group is recorded only if the sender is in it; their
-- roles there are taken from the database, not from the caller. At most
-- 20 a day from one person.
CREATE OR REPLACE FUNCTION submit_feedback(
  p_kind text,
  p_message text,
  p_group_id uuid DEFAULT NULL,
  p_page_path text DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_group uuid;
  v_roles text[];
  v_id uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to send feedback' USING ERRCODE = '42501';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('idea', 'friction', 'bug') THEN
    RAISE EXCEPTION 'Choose what kind of feedback this is' USING ERRCODE = '22023';
  END IF;
  IF char_length(btrim(coalesce(p_message, ''))) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'Write a message of up to 4000 characters' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM platform_feedback f
      WHERE f.person_id = v_me AND f.created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'That is a lot of feedback for one day. Please send the rest tomorrow.'
      USING ERRCODE = '22023';
  END IF;
  IF p_group_id IS NOT NULL AND p_group_id IN (SELECT get_my_group_ids()) THEN
    v_group := p_group_id;
    SELECT coalesce(array_agg(DISTINCT rt.name ORDER BY rt.name), '{}') INTO v_roles
    FROM group_memberships gm JOIN role_types rt ON rt.id = gm.role_type_id
    WHERE gm.person_id = v_me AND gm.group_id = v_group AND gm.ended_at IS NULL;
  END IF;
  INSERT INTO platform_feedback (person_id, group_id, kind, message, page_path, roles, user_agent)
  VALUES (v_me, v_group, p_kind, btrim(p_message), left(p_page_path, 500),
          coalesce(v_roles, '{}'), left(p_user_agent, 400))
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION submit_feedback(text, text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_feedback(text, text, uuid, text, text) TO authenticated;

-- Track a note: its status and the platform admin's own notes.
CREATE OR REPLACE FUNCTION update_feedback(p_id uuid, p_status text, p_notes text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins track feedback' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('new', 'planned', 'in_progress', 'done', 'wont_do') THEN
    RAISE EXCEPTION 'That is not a status' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(p_notes, '')) > 4000 THEN
    RAISE EXCEPTION 'Keep the notes to 4000 characters' USING ERRCODE = '22023';
  END IF;
  UPDATE platform_feedback f
  SET admin_notes = nullif(btrim(coalesce(p_notes, '')), ''),
      status_changed_at = CASE WHEN f.status <> p_status THEN now() ELSE f.status_changed_at END,
      status_changed_by = CASE WHEN f.status <> p_status THEN auth.uid() ELSE f.status_changed_by END,
      status = p_status
  WHERE f.id = p_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'That feedback no longer exists' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION update_feedback(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION update_feedback(uuid, text, text) TO authenticated;

-- Everything sent, newest first, with who and where. Platform admins only.
CREATE OR REPLACE FUNCTION get_platform_feedback()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_platform_admin() THEN RETURN NULL; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
             'id', f.id, 'kind', f.kind, 'message', f.message, 'page_path', f.page_path,
             'roles', to_jsonb(f.roles), 'user_agent', f.user_agent,
             'status', f.status, 'admin_notes', f.admin_notes,
             'status_changed_at', f.status_changed_at, 'created_at', f.created_at,
             'sender_name', p.full_name,
             'group_name', g.name,
             'org_id', o.id, 'org_name', o.name, 'org_code', o.code
           ) ORDER BY f.created_at DESC, f.id)
    FROM platform_feedback f
    JOIN persons p ON p.id = f.person_id
    LEFT JOIN groups g ON g.id = f.group_id
    LEFT JOIN organizations o ON o.id = g.organization_id
  ), '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION get_platform_feedback() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_platform_feedback() TO authenticated;
