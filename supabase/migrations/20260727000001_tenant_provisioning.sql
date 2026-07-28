-- ============================================================================
-- Phase 16.4: atomic tenant provisioning (review tightening #1).
--
-- Onboarding a chapter is a seven-step composition (org → group → roles →
-- term definition → term → first-admin person/membership → claim token).
-- Done as PostgREST calls that chain would strand partial tenants on any
-- mid-way failure — the exact orphaned-state class the budgets/issues/
-- contracts reviews caught. A single SECURITY DEFINER function makes the
-- whole provision one transaction: it either all lands or none of it does.
--
-- The platform-admin gate lives INSIDE the function (is_platform_admin());
-- service role is not needed anywhere in this flow.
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
  v_token text;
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

  -- 1. Organization under the national org
  INSERT INTO organizations (parent_organization_id, name, slug, university_id)
  VALUES (p_parent_org_id, btrim(p_org_name), p_org_slug, p_university_id)
  RETURNING id INTO v_org;

  -- 2. Primary group, defaulted to the platform's default-on feature set
  SELECT default_features INTO v_features FROM platform_settings;
  INSERT INTO groups (organization_id, name, slug, group_type, is_primary, features)
  VALUES (v_org, btrim(p_group_name), p_group_slug, 'chapter', true, COALESCE(v_features, '{}'))
  RETURNING id INTO v_group;

  -- 3. Starter role types: a full-access Admin and a default Member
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

  -- 4. Membership status: reuse the shared base Active if one exists,
  --    otherwise create a group-scoped one
  SELECT id INTO v_status FROM status_definitions
  WHERE group_id IS NULL AND lower(name) = 'active' AND COALESCE(is_base, false)
  LIMIT 1;
  IF v_status IS NULL THEN
    INSERT INTO status_definitions (group_id, name, is_base)
    VALUES (v_group, 'Active', true)
    RETURNING id INTO v_status;
  END IF;

  -- 5. First term (active — the chapter starts using the app now)
  INSERT INTO term_definitions (group_id, name)
  VALUES (v_group, btrim(p_term_name))
  RETURNING id INTO v_definition;

  INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status)
  VALUES (v_group, v_definition, btrim(p_term_name),
          EXTRACT(YEAR FROM p_term_starts)::int, p_term_starts, p_term_ends, 'active')
  RETURNING id INTO v_term;

  -- 6. First admin: person + membership (claimed to an auth user later)
  INSERT INTO persons (full_name, personal_email)
  VALUES (btrim(p_admin_name), lower(btrim(p_admin_email)))
  RETURNING id INTO v_person;

  INSERT INTO group_memberships (group_id, person_id, role_type_id, status_id, started_at)
  VALUES (v_group, v_person, v_admin_role, v_status, CURRENT_DATE);

  -- 7. Claim token (the invite email carries /claim/<token>)
  SELECT id INTO v_caller_person FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  v_token := encode(gen_random_bytes(24), 'hex');
  INSERT INTO claim_tokens (token, email, person_id, group_id, created_by, expires_at)
  VALUES (v_token, lower(btrim(p_admin_email)), v_person, v_group,
          COALESCE(v_caller_person, v_person), now() + interval '14 days');

  RETURN jsonb_build_object(
    'organization_id', v_org,
    'group_id', v_group,
    'term_id', v_term,
    'admin_person_id', v_person,
    'claim_token', v_token
  );
END;
$$;

GRANT EXECUTE ON FUNCTION provision_chapter(uuid, text, text, uuid, text, text, text, date, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION provision_chapter(uuid, text, text, uuid, text, text, text, date, date, text, text) TO service_role;
