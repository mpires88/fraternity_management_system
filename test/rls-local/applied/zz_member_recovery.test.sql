-- Phase 24.4: recovery links for members who lost the email on their account.
CREATE OR REPLACE FUNCTION t.token_row(p_token uuid) RETURNS claim_tokens LANGUAGE sql SECURITY DEFINER AS $$
  SELECT * FROM claim_tokens WHERE token = p_token
$$;
BEGIN;
SELECT t.unclaimed_member() AS np \gset
SELECT t.signed_in('aa000000-0000-0000-0000-000000000001');
SELECT t.signed_in('aa000000-0000-0000-0000-000000000002');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT issue_recovery_link('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', ' New@Mail.com ') AS tok \gset
SELECT t.ok((t.token_row(:'tok')).kind = 'recovery' AND (t.token_row(:'tok')).email = 'new@mail.com', 'an admin can make a recovery link for a member who has signed in, addressed to their new email');
SELECT t.ok((t.token_row(:'tok')).expires_at < now() + interval '4 days', 'it is short-lived');
SELECT issue_recovery_link('6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', 'newer@mail.com') AS tok2 \gset
SELECT t.ok(t.open_invites('bb000000-0000-0000-0000-000000000002') = 1, 'a new one replaces the old one');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001', 'me@mail.com')) = -1, 'an admin cannot make one for themselves');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', :'np', 'x@mail.com')) = -1, 'someone who never signed in gets an invite instead');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', '')) = -1, 'the new email is required');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000004', 'x@mail.com')) = -1, 'not for someone outside the group');
SELECT (issue_member_invite('6a000000-0000-0000-0000-000000000001', :'np')) AS inv \gset
SELECT t.ok((t.token_row(:'inv')).kind = 'invite', 'an ordinary invite is still an invite');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000001', 'x@mail.com')) = -1, 'a plain member cannot make a recovery link');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows(format('SELECT issue_recovery_link(%L, %L, %L)', '6a000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002', 'x@mail.com')) = -1, 'nor the admin of another group');
RESET ROLE;
ROLLBACK;
