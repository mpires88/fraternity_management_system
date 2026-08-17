-- ============================================================================
-- Task 16.5: provision_chapter consumes the national features_default
-- scaffolding. New-group features become
--
--   platform_settings.default_features || parent_organizations.settings->'features_default'
--
-- a per-key overlay: the national tier can force individual modules on or
-- off for its new chapters without restating the whole platform set. A
-- missing or non-object features_default contributes nothing (jsonb_typeof
-- guard — `||` on a scalar would abort provisioning).
--
-- Full body reproduced from 20260812000001; only the v_features derivation
-- changes. No table shape changes; no RLS changes.
-- ============================================================================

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

  -- 16.5: platform default-on set, overlaid per-key by the national tier's
  -- features_default (set in /platform-admin/national-orgs/[id] → Settings)
  SELECT default_features INTO v_features FROM platform_settings;
  SELECT COALESCE(v_features, '{}'::jsonb) ||
         CASE WHEN jsonb_typeof(settings->'features_default') = 'object'
              THEN settings->'features_default'
              ELSE '{}'::jsonb END
    INTO v_features
    FROM parent_organizations WHERE id = p_parent_org_id;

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
