-- Phase 24.2: the chapter's open link and requests to join.
-- The form is filed with the service role.
CREATE OR REPLACE FUNCTION t.join_info(p_token uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$ SELECT get_join_link_info(p_token) $$;
CREATE OR REPLACE FUNCTION t.join_submit(p_token uuid, p jsonb) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$ SELECT submit_join_request(p_token, p) $$;
CREATE OR REPLACE FUNCTION t.join_count(p_status text) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$
  SELECT count(*)::int FROM join_requests WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND status = p_status
$$;
CREATE OR REPLACE FUNCTION t.join_flood() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO join_requests (group_id, email, full_name, status)
  SELECT '6a000000-0000-0000-0000-000000000001', 'x' || n || '@flood.com', 'Flood ' || n, 'declined' FROM generate_series(1, 30) n
$$;

BEGIN;
SELECT t.unclaimed_member() AS np \gset
SELECT t.signed_in('aa000000-0000-0000-0000-000000000001');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format('SELECT set_join_link(%L, %L)', '6a000000-0000-0000-0000-000000000001', 'on')) = -1, 'a plain member cannot turn the join link on');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_join_link('6a000000-0000-0000-0000-000000000001', 'on') ->> 'token' AS link \gset
SELECT t.ok(set_join_link('6a000000-0000-0000-0000-000000000001', 'on') ->> 'token' = :'link', 'turning it on again keeps the same address');
SELECT t.ok(t.join_info(:'link') ->> 'group_name' IS NOT NULL AND t.join_info(gen_random_uuid()) IS NULL, 'the form learns which group a live link is for, and nothing for an unknown one');

SELECT t.ok(t.join_submit(:'link', '{"email":"Grad@Now.com","full_name":"Old Alumnus","grad_year":"1998","member_number":"77"}') = 'ok' AND t.join_count('pending') = 1, 'anyone with the link can ask to join');
SELECT t.ok(t.join_submit(:'link', '{"email":"grad@now.com","full_name":"Old Alumnus again"}') = 'again' AND t.join_count('pending') = 1, 'asking twice from one email files one request, and says so to the app');
SELECT t.ok(t.join_info(:'link') ->> 'group_id' = '6a000000-0000-0000-0000-000000000001', 'the app learns which group to tell');
SELECT t.ok(t.join_submit(:'link', '{"email":"nope","full_name":"X Y"}') = 'invalid' AND t.join_submit(:'link', '{"email":"a@b.co","full_name":"X Y","grad_year":"soon"}') = 'invalid', 'a bad email or year is refused');
SELECT t.ok(t.rows(format('SELECT submit_join_request(%L, %L)', :'link', '{"email":"a@b.co","full_name":"X Y"}')) = -1 AND t.rows(format('SELECT get_join_link_info(%L)', :'link')) = -1, 'signed-in users cannot call the form functions directly');
SELECT t.ok(t.rows('INSERT INTO join_requests (group_id, email, full_name) VALUES (''6a000000-0000-0000-0000-000000000001'', ''a@b.co'', ''X Y'')') = -1, 'nor write a request by hand');

SELECT id AS req FROM join_requests WHERE email = 'grad@now.com' \gset
SELECT t.ok(t.rows('SELECT 1 FROM join_requests') = 1, 'the group''s admin sees the request');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows('SELECT 1 FROM join_requests') = 0 AND t.rows('SELECT 1 FROM group_join_links') = 0, 'a plain member sees no requests and not the link');
SELECT t.ok(t.rows(format('SELECT decide_join_request(%L, %L, %L)', :'req', 'link', :'np')) = -1, 'and cannot decide one');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows('SELECT 1 FROM join_requests') = 0 AND t.rows(format('SELECT decide_join_request(%L, %L)', :'req', 'decline')) = -1, 'the admin of another group sees and decides nothing');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows(format('SELECT decide_join_request(%L, %L, %L)', :'req', 'link', 'bb000000-0000-0000-0000-000000000001')) = -1 AND t.join_count('pending') = 1, 'a request cannot be linked to a profile that is already signed in to');
SELECT t.ok(t.rows(format('SELECT decide_join_request(%L, %L)', :'req', 'link')) = -1, 'linking needs a profile: a request never makes a new one');
SELECT decide_join_request(:'req', 'link', :'np') AS tok \gset
SELECT t.ok(t.invite_email(:'tok') = 'grad@now.com' AND t.join_count('linked') = 1, 'linking makes an invite addressed to the email they gave');
SELECT t.ok((SELECT matched_person_id = :'np' AND decided_by = 'bb000000-0000-0000-0000-000000000001' AND decided_at IS NOT NULL FROM join_requests WHERE id = :'req'), 'and records who approved it and for which profile');
SELECT t.ok(t.rows(format('SELECT decide_join_request(%L, %L)', :'req', 'decline')) = -1, 'a decided request cannot be decided again');

SELECT t.join_submit(:'link', '{"email":"stranger@x.com","full_name":"Some Stranger"}');
SELECT id AS req2 FROM join_requests WHERE email = 'stranger@x.com' \gset
SELECT t.ok(decide_join_request(:'req2', 'decline') IS NULL AND t.join_count('declined') = 1 AND t.open_invites(:'np') = 1, 'declining closes it and makes no invite');

SELECT set_join_link('6a000000-0000-0000-0000-000000000001', 'new') ->> 'token' AS link2 \gset
SELECT t.ok(:'link2' <> :'link' AND t.join_submit(:'link', '{"email":"late@x.com","full_name":"Too Late"}') = 'closed', 'a new address stops the old one');
SELECT t.join_flood();
SELECT t.ok(t.join_submit(:'link2', '{"email":"one@more.com","full_name":"One More"}') = 'busy', 'a link takes a limited number of requests a day');
SELECT set_join_link('6a000000-0000-0000-0000-000000000001', 'off');
SELECT t.ok(t.join_submit(:'link2', '{"email":"off@x.com","full_name":"Link Off"}') = 'closed' AND t.join_info(:'link2') IS NULL, 'turning the link off closes the form');
RESET ROLE;
ROLLBACK;
