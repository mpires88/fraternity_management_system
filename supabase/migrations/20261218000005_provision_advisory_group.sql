-- Phase 18.7: one-step setup of an advisory group (housing corporation,
-- alumni chapter, advisory board) beside an existing chapter, with its
-- relationship to that chapter.
--
-- Mirrors provision_chapter: platform admins only, one transaction, no
-- partial tenants. Creates the group, its starter roles, a first term copied
-- from the chapter's active term, the first admin's membership, and the
-- relationship row with the new group as the overseeing (parent) side.
--
-- The first admin is matched by email to an existing person when there is
-- exactly one (advisory-group admins are usually alumni already on a
-- roster); otherwise a new person is created. A claim link is returned only
-- when that person has no account yet. Nothing here sends email.

CREATE OR REPLACE FUNCTION public.provision_advisory_group(
  p_organization_id uuid,
  p_group_name text,
  p_group_slug text,
  p_group_type text,
  p_relationship_slug text,
  p_active boolean,
  p_admin_email text,
  p_admin_name text
) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  v_email text := lower(btrim(p_admin_email));
  v_parent_org uuid;
  v_chapter uuid;
  v_type uuid;
  v_group uuid;
  v_features jsonb;
  v_admin_role uuid;
  v_status uuid;
  v_definition uuid;
  v_src_term terms%ROWTYPE;
  v_src_def term_definitions%ROWTYPE;
  v_term uuid;
  v_matches int;
  v_person uuid;
  v_has_account boolean := false;
  v_caller_person uuid;
  v_token uuid;
  v_relationship uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can provision groups';
  END IF;

  IF p_group_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' THEN
    RAISE EXCEPTION 'Slugs must be lowercase letters, digits and dashes';
  END IF;
  IF p_group_type !~ '^[a-z][a-z0-9_]{1,40}$' OR p_group_type = 'chapter' THEN
    RAISE EXCEPTION 'Invalid group type';
  END IF;
  IF btrim(p_group_name) = '' OR btrim(p_admin_name) = '' THEN
    RAISE EXCEPTION 'Names cannot be empty';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid admin email';
  END IF;

  SELECT parent_organization_id INTO v_parent_org
    FROM organizations WHERE id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found';
  END IF;

  SELECT id INTO v_chapter FROM groups
   WHERE organization_id = p_organization_id AND is_primary
   LIMIT 1;
  IF v_chapter IS NULL THEN
    RAISE EXCEPTION 'This organization has no primary group to relate to';
  END IF;

  SELECT id INTO v_type FROM org_relationship_types WHERE slug = p_relationship_slug;
  IF v_type IS NULL THEN
    RAISE EXCEPTION 'Unknown relationship type';
  END IF;

  -- Same feature defaults a chapter gets: platform set, overlaid by national
  SELECT default_features INTO v_features FROM platform_settings;
  SELECT COALESCE(v_features, '{}'::jsonb) ||
         CASE WHEN jsonb_typeof(settings->'features_default') = 'object'
              THEN settings->'features_default'
              ELSE '{}'::jsonb END
    INTO v_features
    FROM parent_organizations WHERE id = v_parent_org;

  INSERT INTO groups (organization_id, name, slug, group_type, is_primary, features)
  VALUES (p_organization_id, btrim(p_group_name), p_group_slug, p_group_type, false,
          COALESCE(v_features, '{}'))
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

  -- First term: a copy of the chapter's active term, so officers can be
  -- entered straight away. The group's admins can change it in Settings.
  SELECT * INTO v_src_term FROM terms
   WHERE group_id = v_chapter AND status = 'active'
   ORDER BY starts_on DESC LIMIT 1;
  IF FOUND THEN
    SELECT * INTO v_src_def FROM term_definitions WHERE id = v_src_term.definition_id;
    INSERT INTO term_definitions (group_id, name, slug, ordinal,
                                  start_month, start_day, end_month, end_day)
    VALUES (v_group, v_src_def.name, v_src_def.slug, 1,
            v_src_def.start_month, v_src_def.start_day,
            v_src_def.end_month, v_src_def.end_day)
    RETURNING id INTO v_definition;

    INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status,
                       has_budget, has_elections, has_rollover, has_rush, officer_selection)
    VALUES (v_group, v_definition, v_src_term.name, v_src_term.year,
            v_src_term.starts_on, v_src_term.ends_on, 'active',
            true, true, true, false, v_src_term.officer_selection)
    RETURNING id INTO v_term;
  END IF;

  -- First admin: reuse the one person with this email, else create one
  SELECT count(*) INTO v_matches FROM persons
   WHERE lower(personal_email) = v_email OR lower(school_email) = v_email;
  IF v_matches > 1 THEN
    RAISE EXCEPTION 'More than one person has that email — use an address only one person has';
  ELSIF v_matches = 1 THEN
    SELECT id, auth_user_id IS NOT NULL INTO v_person, v_has_account FROM persons
     WHERE lower(personal_email) = v_email OR lower(school_email) = v_email;
  ELSE
    v_person := gen_random_uuid();
    INSERT INTO persons (id, full_name, personal_email, school_email)
    VALUES (v_person, btrim(p_admin_name), v_email, v_email);
  END IF;

  INSERT INTO group_memberships (group_id, person_id, role_type_id, status_id, started_at)
  VALUES (v_group, v_person, v_admin_role, v_status, CURRENT_DATE);

  SELECT id INTO v_caller_person FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;

  IF NOT v_has_account THEN
    v_token := gen_random_uuid();
    INSERT INTO claim_tokens (token, email, person_id, group_id, created_by, expires_at)
    VALUES (v_token, v_email, v_person, v_group,
            COALESCE(v_caller_person, v_person), now() + interval '14 days');
  END IF;

  -- The new group is the overseeing (parent) side. `pending` keeps a dormant
  -- group's relationship on record without granting it anything.
  INSERT INTO group_relationships (parent_group_id, child_group_id, relationship_type_id,
                                   status, created_by, settings)
  VALUES (v_group, v_chapter, v_type,
          CASE WHEN p_active THEN 'active' ELSE 'pending' END,
          v_caller_person, jsonb_build_object('proposed_by', 'parent'))
  RETURNING id INTO v_relationship;

  RETURN jsonb_build_object(
    'group_id', v_group,
    'term_id', v_term,
    'relationship_id', v_relationship,
    'admin_person_id', v_person,
    'admin_was_existing', v_matches = 1,
    'claim_token', v_token::text
  );
END;
$_$;

REVOKE ALL ON FUNCTION public.provision_advisory_group(uuid, text, text, text, text, boolean, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.provision_advisory_group(uuid, text, text, text, text, boolean, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.provision_advisory_group(uuid, text, text, text, text, boolean, text, text) TO authenticated, service_role;
