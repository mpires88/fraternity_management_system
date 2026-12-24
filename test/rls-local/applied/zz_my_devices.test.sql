-- Phase 25.1: a person's own signed-in devices.
CREATE OR REPLACE FUNCTION t.session(p_auth uuid, p_agent text, p_ago interval DEFAULT '0') RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO auth.sessions (user_id, user_agent, created_at, updated_at) VALUES (p_auth, p_agent, now() - p_ago, now() - p_ago) RETURNING id
$$;
CREATE OR REPLACE FUNCTION t.sessions_of(p_auth uuid) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$
  SELECT count(*)::int FROM auth.sessions WHERE user_id = p_auth
$$;
-- Signs in as p_auth on the device whose session is p_session.
CREATE OR REPLACE FUNCTION t.login_on(p_auth uuid, p_session uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM t.login(p_auth);
  PERFORM set_config('request.jwt.claims', json_build_object('session_id', p_session)::text, true);
END $$;
BEGIN;
SELECT t.session('aa000000-0000-0000-0000-000000000001', 'laptop') AS s1 \gset
SELECT t.session('aa000000-0000-0000-0000-000000000001', 'phone', '2 days') AS s2 \gset
SELECT t.session('aa000000-0000-0000-0000-000000000001', 'old tablet', '9 days') AS s3 \gset
SELECT t.session('aa000000-0000-0000-0000-000000000002', 'someone else') AS o1 \gset
SELECT t.login_on('aa000000-0000-0000-0000-000000000001', :'s1');
SELECT t.ok((SELECT count(*) FROM get_my_sessions()) = 3, 'a person sees their own devices and nobody else''s');
SELECT t.ok((SELECT user_agent FROM get_my_sessions() LIMIT 1) = 'laptop' AND (SELECT is_current FROM get_my_sessions() LIMIT 1), 'this device comes first and is marked');
SELECT t.ok((SELECT count(*) FROM get_my_sessions() WHERE is_current) = 1, 'only one is this device');
SELECT t.ok(t.rows('SELECT 1 FROM auth.sessions') = -1, 'the sessions table itself is not readable');
SELECT t.ok(end_my_session(:'s3'), 'a person can sign one of their devices out');
SELECT t.ok(NOT end_my_session(:'s3'), 'a second try reports nothing ended');
SELECT t.ok(NOT end_my_session(:'o1') AND t.sessions_of('aa000000-0000-0000-0000-000000000002') = 1, 'not someone else''s device');
SELECT t.ok(t.rows(format('SELECT end_my_session(%L)', :'s1')) = -1, 'not this device, which has Sign out');
SELECT t.ok(end_my_other_sessions() = 1, 'sign out everywhere else ends the others');
SELECT t.ok((SELECT count(*) FROM get_my_sessions() WHERE is_current) = 1 AND t.sessions_of('aa000000-0000-0000-0000-000000000001') = 1, 'and keeps this device');
SELECT t.ok(t.sessions_of('aa000000-0000-0000-0000-000000000002') = 1, 'and leaves other people alone');
SELECT t.ok(t.rows(format('SELECT end_all_sessions(%L)', 'aa000000-0000-0000-0000-000000000002')) = -1, 'a signed-in person cannot end all of someone''s sessions');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT set_config('request.jwt.claims', '', true);
SELECT t.ok(end_my_other_sessions() = 0 AND t.sessions_of('aa000000-0000-0000-0000-000000000002') = 1, 'when this device is unknown, nothing is ended');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT t.ok(t.rows('SELECT * FROM get_my_sessions()') = -1, 'signed out, there is nothing to ask');
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT t.ok(end_all_sessions('aa000000-0000-0000-0000-000000000002') = 1, 'the server can end every session of an account, after a recovery');
RESET ROLE;
ROLLBACK;
