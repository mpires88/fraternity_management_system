-- Phase 25.1: a person sees the devices signed in to their account and can
-- sign any of them out.
--
-- Supabase keeps one row per sign-in in auth.sessions, which the API does
-- not expose. These functions read and end only the caller's own rows.
-- Ending a session deletes its row: that device can no longer refresh, and
-- its next request is refused.
--
--   get_my_sessions()         the caller's sessions, newest use first
--   end_my_session(id)        one of the caller's sessions, never this one
--   end_my_other_sessions()   all but this one; returns how many
--   end_all_sessions(user)    service role only: after a recovery link is
--                             used, whoever held the old sign-in is put out

CREATE OR REPLACE FUNCTION get_my_sessions()
RETURNS TABLE (id uuid, created_at timestamptz, last_used_at timestamptz, user_agent text, is_current boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id,
         s.created_at,
         coalesce(s.refreshed_at AT TIME ZONE 'UTC', s.updated_at, s.created_at),
         s.user_agent,
         s.id::text = coalesce(auth.jwt() ->> 'session_id', '')
  FROM auth.sessions s
  WHERE s.user_id = auth.uid()
    AND (s.not_after IS NULL OR s.not_after > now())
  ORDER BY 5 DESC, 3 DESC
  LIMIT 50
$$;
REVOKE ALL ON FUNCTION get_my_sessions() FROM PUBLIC;
REVOKE ALL ON FUNCTION get_my_sessions() FROM anon;
GRANT EXECUTE ON FUNCTION get_my_sessions() TO authenticated;

CREATE OR REPLACE FUNCTION end_my_session(p_session_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_n int;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF p_session_id::text = coalesce(auth.jwt() ->> 'session_id', '') THEN
    RAISE EXCEPTION 'To sign out of this device, use Sign out.' USING ERRCODE = 'P0001';
  END IF;
  DELETE FROM auth.sessions s WHERE s.id = p_session_id AND s.user_id = auth.uid();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END $$;
REVOKE ALL ON FUNCTION end_my_session(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION end_my_session(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION end_my_session(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION end_my_other_sessions()
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n int;
  v_current text := nullif(auth.jwt() ->> 'session_id', '');
BEGIN
  -- Without knowing which session is this one, it would sign this device out too.
  IF auth.uid() IS NULL OR v_current IS NULL THEN RETURN 0; END IF;
  DELETE FROM auth.sessions s WHERE s.user_id = auth.uid() AND s.id::text <> v_current;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION end_my_other_sessions() FROM PUBLIC;
REVOKE ALL ON FUNCTION end_my_other_sessions() FROM anon;
GRANT EXECUTE ON FUNCTION end_my_other_sessions() TO authenticated;

CREATE OR REPLACE FUNCTION end_all_sessions(p_user_id uuid)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_n int;
BEGIN
  DELETE FROM auth.sessions s WHERE s.user_id = p_user_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION end_all_sessions(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION end_all_sessions(uuid) FROM anon;
REVOKE ALL ON FUNCTION end_all_sessions(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION end_all_sessions(uuid) TO service_role;
