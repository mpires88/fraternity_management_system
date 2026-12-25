-- Phase 25.2: platform email switches, and the record of an emailed invite.
CREATE OR REPLACE FUNCTION t.email_options() RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$
  SELECT email_options FROM platform_settings
$$;
CREATE OR REPLACE FUNCTION t.mark_emailed(p_token uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE claim_tokens SET emailed_at = now() WHERE token = p_token
$$;
BEGIN;
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;
SELECT t.ok(t.email_options() = '{}'::jsonb, 'every email switch starts off');
SELECT t.unclaimed_member() AS np \gset
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT email_options FROM platform_settings) = '{}'::jsonb, 'a signed-in person can read the switches');
UPDATE platform_settings SET email_options = '{"invite_emails": true}';
SELECT t.ok(t.email_options() = '{}'::jsonb, 'a chapter admin cannot turn one on');
UPDATE platform_settings SET email_templates = '{"invite": {"subject": "x", "body": "{link}"}}';
SELECT t.ok((SELECT email_templates FROM platform_settings) = '{}'::jsonb, 'nor change what an email says');
SELECT issue_member_invite('6a000000-0000-0000-0000-000000000001', :'np') AS tok \gset
SELECT t.ok((SELECT invite_emailed_at FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = :'np') IS NULL, 'a link that was only copied is not marked emailed');
SELECT t.ok(t.rows(format('UPDATE claim_tokens SET emailed_at = now() WHERE token = %L RETURNING 1', :'tok')) <= 0, 'an admin cannot mark it emailed by hand');
RESET ROLE;
SELECT t.mark_emailed(:'tok');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT invite_emailed_at FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = :'np') IS NOT NULL, 'once emailed, the roster says so');
SELECT issue_member_invite('6a000000-0000-0000-0000-000000000001', :'np') AS tok2 \gset
SELECT t.ok((SELECT invite_emailed_at FROM get_member_login_states('6a000000-0000-0000-0000-000000000001') WHERE person_id = :'np') IS NULL, 'a new link starts unsent');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM get_member_login_states('6a000000-0000-0000-0000-000000000001')) = 0, 'a plain member still learns nothing');
RESET ROLE;
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
UPDATE platform_settings SET email_options = '{"invite_emails": true}';
SELECT t.ok(t.email_options() = '{"invite_emails": true}'::jsonb, 'a platform admin can turn one on');
UPDATE platform_settings SET email_templates = '{"invite": {"subject": "x", "body": "{link}"}}';
SELECT t.ok((SELECT email_templates -> 'invite' ->> 'subject' FROM platform_settings) = 'x', 'and edit what an email says');
RESET ROLE;
ROLLBACK;
