-- Phase 22.1: feedback to the platform admin.
\set g1 '''6a000000-0000-0000-0000-000000000001'''
CREATE OR REPLACE FUNCTION t.fb(p_col text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v text; BEGIN
  EXECUTE format('SELECT %I::text FROM platform_feedback ORDER BY created_at DESC, id LIMIT 1', p_col) INTO v;
  RETURN v;
END $$;
CREATE OR REPLACE FUNCTION t.fb_count() RETURNS int LANGUAGE sql SECURITY DEFINER AS $$ SELECT count(*)::int FROM platform_feedback $$;
CREATE OR REPLACE FUNCTION t.fb_id() RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$ SELECT id FROM platform_feedback ORDER BY created_at DESC, id LIMIT 1 $$;
CREATE OR REPLACE FUNCTION t.make_platform_admin(p_auth uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO platform_admins (id, email) VALUES (p_auth, 'pa@test.com')
$$;

BEGIN;
SELECT t.make_platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT submit_feedback('idea', '  A calendar export would help.  ', :g1, '/sn-mit/chapter/events', 'TestBrowser/1.0');
SELECT t.ok(t.fb('message') = 'A calendar export would help.' AND t.fb('status') = 'new' AND t.fb('group_id') = :g1, 'a member sends feedback from a page of their group');
SELECT t.ok(t.fb('person_id') = 'bb000000-0000-0000-0000-000000000002' AND t.fb('roles') <> '{}', 'it records who sent it and their roles there');
SELECT t.ok(t.rows('SELECT 1 FROM platform_feedback') = 0, 'the sender cannot read feedback back, not even their own');
SELECT t.ok(get_platform_feedback() IS NULL, 'or list it');
SELECT t.ok(t.rows($$INSERT INTO platform_feedback (person_id, kind, message) VALUES ('bb000000-0000-0000-0000-000000000002', 'bug', 'x')$$) = -1, 'nobody inserts into the table directly');
SELECT t.ok(t.rows($$UPDATE platform_feedback SET status = 'done'$$) = -1, 'or updates it');
SELECT t.ok(t.rows($$DELETE FROM platform_feedback$$) = -1, 'or deletes from it');
SELECT t.ok(t.rows(format('SELECT update_feedback(%L, %L, %L)', t.fb_id(), 'done', 'mine')) = -1, 'a member cannot set a status');
SELECT t.ok(t.rows($$SELECT submit_feedback('praise', 'x')$$) = -1, 'the kind must be one of the three');
SELECT t.ok(t.rows($$SELECT submit_feedback('bug', '   ')$$) = -1, 'an empty message is refused');
SELECT submit_feedback('bug', 'Sent from a group I am not in', '6a000000-0000-0000-0000-000000000002');
SELECT t.ok(t.fb_count() = 2 AND EXISTS (SELECT 1 FROM (SELECT t.fb_count()) x) , 'feedback naming a group the sender is not in is still accepted');

-- a chapter admin is not a platform admin
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('SELECT 1 FROM platform_feedback') = 0 AND get_platform_feedback() IS NULL, 'a chapter admin does not see their members'' feedback');

SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(jsonb_array_length(get_platform_feedback()) = 2, 'the platform admin sees everything sent');
SELECT t.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(get_platform_feedback()) f WHERE f ->> 'message' LIKE 'A calendar%' AND f ->> 'sender_name' IS NOT NULL AND f ->> 'org_code' IS NOT NULL AND f ->> 'page_path' = '/sn-mit/chapter/events'), 'with who sent it, from which chapter and page');
SELECT t.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(get_platform_feedback()) f WHERE f ->> 'message' LIKE 'Sent from%' AND f ->> 'group_name' IS NULL), 'a group the sender is not in is not recorded');
SELECT update_feedback(t.fb_id(), 'planned', '  For the spring release  ');
SELECT t.ok(t.fb('status') = 'planned' AND t.fb('admin_notes') = 'For the spring release' AND t.fb('status_changed_by') = 'aa000000-0000-0000-0000-000000000009', 'the platform admin sets a status and keeps notes');
SELECT t.ok(t.rows(format('SELECT update_feedback(%L, %L, NULL)', t.fb_id(), 'archived')) = -1, 'only the known statuses');
SELECT t.ok(t.rows(format('SELECT update_feedback(%L, %L, NULL)', gen_random_uuid(), 'done')) = -1, 'updating feedback that is not there fails rather than passing silently');
ROLLBACK;

-- the daily limit
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT count(submit_feedback('idea', 'Note ' || i)) FROM generate_series(1, 20) i \gset n_
SELECT t.ok(t.fb_count() = 20, 'twenty in a day are accepted');
SELECT t.ok(t.rows($$SELECT submit_feedback('idea', 'One more')$$) = -1, 'the twenty-first is refused');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT submit_feedback('idea', 'From someone else')$$) = 1, 'the limit is per person');
ROLLBACK;

BEGIN;  -- not callable with the public key (20261222000002)
SELECT t.ok((SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('submit_feedback', 'update_feedback', 'get_platform_feedback')
  AND has_function_privilege('anon', p.oid, 'execute')) = 0,
  'no feedback function can be called without signing in');
SELECT t.ok(has_function_privilege('authenticated', 'submit_feedback(text, text, uuid, text, text)', 'execute')
  AND has_function_privilege('authenticated', 'update_feedback(uuid, text, text)', 'execute')
  AND has_function_privilege('authenticated', 'get_platform_feedback()', 'execute'),
  'signed-in people keep their access');
ROLLBACK;
