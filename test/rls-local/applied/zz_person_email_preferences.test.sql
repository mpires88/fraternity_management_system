-- Phase 25.4: primary email and "no longer used".
CREATE OR REPLACE FUNCTION t.email_prefs(p uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT coalesce(primary_email, '-') || '/' || school_email_inactive || '/' || personal_email_inactive FROM persons WHERE id = p
$$;
BEGIN;
UPDATE persons SET personal_email = 'two@home.com' WHERE id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.email_prefs('bb000000-0000-0000-0000-000000000002') = '-/false/false', 'nothing is chosen to start');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
UPDATE persons SET primary_email = 'personal' WHERE id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.email_prefs('bb000000-0000-0000-0000-000000000002') = 'personal/false/false', 'a person can choose their primary email');
UPDATE persons SET school_email_inactive = true WHERE id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.email_prefs('bb000000-0000-0000-0000-000000000002') = 'personal/true/false', 'and mark the other as no longer used');
SELECT t.ok(t.rows('UPDATE persons SET personal_email_inactive = true WHERE id = ''bb000000-0000-0000-0000-000000000002'' RETURNING 1') = -1, 'the primary email cannot be one that is no longer used');
SELECT t.ok(t.rows('UPDATE persons SET primary_email = ''work'' WHERE id = ''bb000000-0000-0000-0000-000000000002'' RETURNING 1') = -1, 'primary is the school or the personal email');
SELECT t.ok(t.rows('UPDATE persons SET primary_email = ''school'' WHERE id = ''bb000000-0000-0000-0000-000000000001'' RETURNING 1') = 0, 'a member cannot set an officer''s');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
UPDATE persons SET primary_email = NULL, personal_email_inactive = true WHERE id = 'bb000000-0000-0000-0000-000000000002';
SELECT t.ok(t.email_prefs('bb000000-0000-0000-0000-000000000002') = '-/true/true', 'an admin can mark a member''s emails, for someone who cannot sign in');
SELECT t.ok(t.rows('UPDATE persons SET primary_email = ''personal'' WHERE id = ''bb000000-0000-0000-0000-000000000001'' RETURNING 1') = -1, 'primary cannot be a personal email that is not there');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows('UPDATE persons SET school_email_inactive = true WHERE id = ''bb000000-0000-0000-0000-000000000002'' RETURNING 1') = 0, 'an outsider cannot');
RESET ROLE;
ROLLBACK;
