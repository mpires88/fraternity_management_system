-- ============================================================================
-- Phase 16 review fixes (SQL portion) — four confirmed findings from the
-- 2026-08-12 review of 624b002..8ec46ff:
--
-- 1. platform_settings audit trigger: log_data_change() inserts new.id into
--    data_change_log.record_id (uuid NOT NULL), but platform_settings.id is
--    the boolean singleton guard — every UPDATE failed with 42804. The table
--    gets a dedicated logger that stamps a fixed sentinel record_id.
-- 2. prevent_last_platform_admin: the unlocked count(*) races — at exactly
--    two admins, two concurrent single-row DELETEs each saw count=2 and
--    together could empty the table. An advisory xact lock serializes them.
-- 3. provision_chapter: the base member status was matched on display name
--    (lower(name) = 'active'); the codebase keys statuses on slug, so a
--    cosmetic rename would silently fork per-tenant duplicate statuses.
--    Now matches slug = 'active'.
-- 4. platform_admins INSERT (granting platform admin — the security-critical
--    event) was never audited: log_data_change() handles UPDATE/DELETE only.
--    data_change_log.action now admits 'INSERT' and a dedicated grant logger
--    records it. Like platform_settings, these audit rows are group-NULL.
-- ============================================================================

-- ── 1. platform_settings audit trigger ──────────────────────────────────────

CREATE OR REPLACE FUNCTION log_platform_settings_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- The PK is the boolean singleton guard, not a uuid; record_id gets a
  -- fixed sentinel so the shared log table needs no schema change.
  IF TG_OP = 'DELETE' THEN
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, changed_by)
    VALUES (TG_TABLE_NAME, '00000000-0000-0000-0000-000000000001'::uuid, NULL,
            'DELETE', to_jsonb(old), (SELECT get_my_person_id()));
    RETURN old;
  ELSE
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, new_data, changed_by)
    VALUES (TG_TABLE_NAME, '00000000-0000-0000-0000-000000000001'::uuid, NULL,
            'UPDATE', to_jsonb(old), to_jsonb(new), (SELECT get_my_person_id()));
    RETURN new;
  END IF;
END;
$$;

DROP TRIGGER platform_settings_audit ON platform_settings;
CREATE TRIGGER platform_settings_audit
  AFTER UPDATE OR DELETE ON platform_settings
  FOR EACH ROW EXECUTE FUNCTION log_platform_settings_change();

-- ── 2. last-admin guard: serialize concurrent revokes ───────────────────────

CREATE OR REPLACE FUNCTION prevent_last_platform_admin()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Without the lock, two concurrent single-row deletes at admin-count 2
  -- each see count=2 and together empty the table. The advisory xact lock
  -- makes the second delete wait for the first to commit, so it recounts
  -- and raises. Released automatically at transaction end.
  PERFORM pg_advisory_xact_lock(hashtext('platform_admins_last_guard'));
  IF (SELECT count(*) FROM platform_admins) <= 1 THEN
    RAISE EXCEPTION 'Cannot remove the last platform admin';
  END IF;
  RETURN OLD;
END;
$$;

-- ── 3. provision_chapter: base status by slug, not display name ─────────────
-- Full body reproduced from 20260727000007; only the status lookup changes.

CREATE OR REPLACE FUNCTION provision_chapter(
  p_parent_org_id uuid,
  p_org_name text,
  p_org_slug text,
  p_university_id uuid,
  p_group_name text,
  p_group_slug text,
  p_term_name text,
  p_term_starts date,
  p_term_ends date,
  p_admin_email text,
  p_admin_name text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org uuid;
  v_group uuid;
  v_features jsonb;
  v_admin_role uuid;
  v_status uuid;
  v_definition uuid;
  v_term uuid;
  v_person uuid;
  v_caller_person uuid;
  v_token uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can provision tenants';
  END IF;

  IF p_org_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' OR p_group_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' THEN
    RAISE EXCEPTION 'Slugs must be lowercase letters, digits and dashes';
  END IF;
  IF btrim(p_org_name) = '' OR btrim(p_group_name) = ''
     OR btrim(p_term_name) = '' OR btrim(p_admin_name) = '' THEN
    RAISE EXCEPTION 'Names cannot be empty';
  END IF;
  IF p_admin_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid admin email';
  END IF;
  IF p_term_ends <= p_term_starts THEN
    RAISE EXCEPTION 'The term must end after it starts';
  END IF;

  INSERT INTO organizations (parent_organization_id, name, slug, org_type, university_id)
  VALUES (p_parent_org_id, btrim(p_org_name), p_org_slug, 'chapter', p_university_id)
  RETURNING id INTO v_org;

  SELECT default_features INTO v_features FROM platform_settings;
  INSERT INTO groups (organization_id, name, slug, group_type, is_primary, features)
  VALUES (v_org, btrim(p_group_name), p_group_slug, 'chapter', true, COALESCE(v_features, '{}'))
  RETURNING id INTO v_group;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Admin', 'admin', 'full', false,
          true, true, true, true, true, true, true, true, true)
  RETURNING id INTO v_admin_role;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Member', 'member', 'limited', true,
          true, true, true, true, false, true, true, true, false);

  -- Review fix: match the codebase's stable key (slug), not the display name
  SELECT id INTO v_status FROM status_definitions
  WHERE group_id IS NULL AND slug = 'active' AND COALESCE(is_base, false)
  LIMIT 1;
  IF v_status IS NULL THEN
    INSERT INTO status_definitions (group_id, name, slug, is_base)
    VALUES (v_group, 'Active', 'active', true)
    RETURNING id INTO v_status;
  END IF;

  INSERT INTO term_definitions (group_id, name, slug, ordinal, start_month, start_day, end_month, end_day)
  VALUES (v_group, btrim(p_term_name),
          regexp_replace(lower(btrim(p_term_name)), '[^a-z0-9]+', '-', 'g'),
          1,
          EXTRACT(MONTH FROM p_term_starts)::int, EXTRACT(DAY FROM p_term_starts)::int,
          EXTRACT(MONTH FROM p_term_ends)::int, EXTRACT(DAY FROM p_term_ends)::int)
  RETURNING id INTO v_definition;

  INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status,
                     has_budget, has_elections, has_rollover, has_rush, officer_selection)
  VALUES (v_group, v_definition, btrim(p_term_name),
          EXTRACT(YEAR FROM p_term_starts)::int, p_term_starts, p_term_ends, 'active',
          true, true, true, false, 'elected')
  RETURNING id INTO v_term;

  v_person := gen_random_uuid();
  INSERT INTO persons (id, full_name, personal_email, school_email)
  VALUES (v_person, btrim(p_admin_name), lower(btrim(p_admin_email)), lower(btrim(p_admin_email)));

  INSERT INTO group_memberships (group_id, person_id, role_type_id, status_id, started_at)
  VALUES (v_group, v_person, v_admin_role, v_status, CURRENT_DATE);

  SELECT id INTO v_caller_person FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  v_token := gen_random_uuid();
  INSERT INTO claim_tokens (token, email, person_id, group_id, created_by, expires_at)
  VALUES (v_token, lower(btrim(p_admin_email)), v_person, v_group,
          COALESCE(v_caller_person, v_person), now() + interval '14 days');

  RETURN jsonb_build_object(
    'organization_id', v_org,
    'group_id', v_group,
    'term_id', v_term,
    'admin_person_id', v_person,
    'claim_token', v_token::text
  );
END;
$$;

-- ── 4. audit platform-admin grants ──────────────────────────────────────────

ALTER TABLE data_change_log DROP CONSTRAINT data_change_log_action_check;
ALTER TABLE data_change_log ADD CONSTRAINT data_change_log_action_check
  CHECK (action = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'DELETE'::text]));

CREATE OR REPLACE FUNCTION log_platform_admin_grant()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO data_change_log (table_name, record_id, group_id, action, new_data, changed_by)
  VALUES (TG_TABLE_NAME, new.id, NULL, 'INSERT', to_jsonb(new), (SELECT get_my_person_id()));
  RETURN new;
END;
$$;

CREATE TRIGGER platform_admins_grant_audit
  AFTER INSERT ON platform_admins
  FOR EACH ROW EXECUTE FUNCTION log_platform_admin_grant();
