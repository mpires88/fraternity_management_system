-- The feedback functions are not callable with the public key.
--
-- 20261222000001 revoked them from PUBLIC only. Supabase grants EXECUTE on
-- every new function to anon and authenticated by name, so all three stayed
-- callable without signing in (CLAUDE.md, recurring finding 7; same as
-- 20261221000017 and 20261221000028). Each one refuses such a caller itself
-- (no person, or not a platform admin), so nothing was readable or
-- writable; this closes the door rather than relying on that.
-- Signed-in people keep their access: the app calls all three.

REVOKE ALL ON FUNCTION submit_feedback(text, text, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION update_feedback(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_platform_feedback() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION submit_feedback(text, text, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION update_feedback(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION get_platform_feedback() TO authenticated;
