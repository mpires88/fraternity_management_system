-- Phase 24.1: inviting members whose profile already exists.
CREATE OR REPLACE FUNCTION t.signed_in(p_auth uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE auth.users SET last_sign_in_at = now() WHERE id = p_auth
$$;
-- A profile in the chapter that has no login at all.
CREATE OR REPLACE FUNCTION t.unclaimed_member() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v uuid := gen_random_uuid(); BEGIN
  INSERT INTO persons (id, full_name, school_email, personal_email) VALUES (v, 'Old Alumnus', 'Old@School.edu', 'old@home.com');
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id)
  VALUES (v, '6a000000-0000-0000-0000-000000000001', '7a000000-0000-0000-0000-000000000012', '5a000000-0000-0000-0000-000000000002');
  RETURN v;
END $$;
CREATE OR REPLACE FUNCTION t.open_invites(p_person uuid) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$
  SELECT count(*)::int FROM claim_tokens WHERE person_id = p_person AND claimed_at IS NULL AND expires_at > now()
$$;
CREATE OR REPLACE FUNCTION t.invite_email(p_token uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT email FROM claim_tokens WHERE token = p_token
$$;
CREATE OR REPLACE FUNCTION t.login_state(p_person uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$ SELECT person_login_state(p_person) $$;

BEGIN;
SELECT t.unclaimed_member() AS np \gset
-- person 1 (officer) has signed in; person 2 has a login nobody has used.
SELECT t.signed_in('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.login_state(:'np') = 'none' AND t.login_state('bb000000-0000-0000-0000-000000000002') = 'never' AND t.login_state('bb000000-0000-0000-0000-000000000001') = 'signed_in', 'three states: no login, never signed in, signed in');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT state FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = :'np') = 'none', 'an admin sees who has no login');
SELECT t.ok((SELECT state FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = 'bb000000-0000-0000-0000-000000000002') = 'never', 'and who has never signed in');
SELECT t.ok((SELECT count(*) FROM get_member_login_states('6a000000-0000-0000-0000-000000000002')) = 0, 'but nothing for a group they do not run');
SELECT issue_member_invite('6a000000-0000-0000-0000-000000000001', :'np') AS tok1 \gset
SELECT t.ok(t.invite_email(:'tok1') = 'old@school.edu', 'an invite is addressed to the school email by default');
SELECT t.ok((SELECT invite_expires_at FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = :'np') > now(), 'the roster shows the invite is open');
SELECT issue_member_invite('6a000000-0000-0000-0000-000000000001', :'np', ' New@Mail.com ') AS tok2 \gset
SELECT t.ok(t.open_invites(:'np') = 1 AND t.invite_email(:'tok2') = 'new@mail.com', 'a new link replaces the old one, and can go to another email');
SELECT t.ok(issue_member_invite('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002') IS NOT NULL, 'a member whose login was never used can be invited');
SELECT t.ok(t.rows(format('SELECT issue_member_invite(%L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001')) = -1, 'someone who has signed in cannot be invited again');
SELECT t.ok(t.rows(format('SELECT issue_member_invite(%L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000004')) = -1, 'nor someone outside the group');
SELECT t.ok(t.rows(format('SELECT issue_member_invite(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', :'np', 'not an email')) = -1, 'nor to something that is not an email');
SELECT t.ok(t.rows(format('SELECT person_login_state(%L)', :'np')) = -1, 'the state of one person cannot be asked for directly');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM get_member_login_states('6a000000-0000-0000-0000-000000000001')) = 0, 'a plain member sees no sign-in states');
SELECT t.ok(t.rows(format('SELECT issue_member_invite(%L, %L)', '6a000000-0000-0000-0000-000000000001', :'np')) = -1, 'and cannot make an invite');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows(format('SELECT issue_member_invite(%L, %L)', '6a000000-0000-0000-0000-000000000001', :'np')) = -1, 'nor can the admin of another group');
RESET ROLE;
ROLLBACK;
