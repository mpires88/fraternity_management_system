-- Chapter address codes: a fixed code per national and per school.
--
-- Owner, 2026-12-30. A chapter's address code (organizations.code, as in
-- /snu-mit/chapter/...) is now built from two assigned parts:
--   * the national: exactly three letters           (snu)
--   * the school:   two to six letters or digits    (mit, ucla, purdue)
-- Neither can be worked out by rule (initials and school abbreviations both
-- collide), so each is stored, unique, and set by a platform admin.
-- A chapter's old code keeps working: it is remembered and redirected.

-- ── The two parts ────────────────────────────────────────────────────────
ALTER TABLE parent_organizations ADD COLUMN code text;
ALTER TABLE parent_organizations ADD CONSTRAINT parent_organizations_code_format
  CHECK (code IS NULL OR code ~ '^[a-z]{3}$');
CREATE UNIQUE INDEX parent_organizations_code_idx ON parent_organizations (code) WHERE code IS NOT NULL;

ALTER TABLE universities ADD COLUMN code text;
ALTER TABLE universities ADD CONSTRAINT universities_code_format
  CHECK (code IS NULL OR code ~ '^[a-z][a-z0-9]{1,5}$');
CREATE UNIQUE INDEX universities_code_idx ON universities (code) WHERE code IS NOT NULL;

-- A first guess at a national's three letters, for a platform admin to
-- check: "Sigma Nu" -> snu, "Sigma Alpha Epsilon" -> sae, "Acacia" -> aca.
CREATE FUNCTION suggest_national_code(p_name text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  v text := coalesce(p_name, '');
  w text[];
BEGIN
  v := regexp_replace(v, ',?\s+(inc|incorporated|llc|ltd|corp|corporation|co)\.?$', '', 'i');
  v := regexp_replace(v, ',?\s+international$', '', 'i');
  v := regexp_replace(v, ',?\s+(national|international)?\s*(fraternity|sorority|society)$', '', 'i');
  v := btrim(lower(regexp_replace(v, '[^A-Za-z ]', ' ', 'g')));
  IF v = '' THEN RETURN NULL; END IF;
  w := regexp_split_to_array(v, '\s+');
  v := CASE
    WHEN array_length(w, 1) >= 3 THEN left(w[1], 1) || left(w[2], 1) || left(w[3], 1)
    WHEN array_length(w, 1) = 2 THEN left(w[1], 1) || left(w[2], 2)
    ELSE left(w[1], 3)
  END;
  RETURN CASE WHEN v ~ '^[a-z]{3}$' THEN v ELSE NULL END;
END;
$$;
REVOKE ALL ON FUNCTION suggest_national_code(text) FROM PUBLIC, anon, authenticated;

-- Nationals and schools already here get a code where the guess is free.
-- Anything that collides is left empty for a platform admin to settle.
DO $$
DECLARE r record; v text;
BEGIN
  FOR r IN SELECT id, name FROM parent_organizations ORDER BY name, id LOOP
    v := suggest_national_code(r.name);
    IF v IS NOT NULL AND NOT EXISTS (SELECT 1 FROM parent_organizations WHERE code = v) THEN
      UPDATE parent_organizations SET code = v WHERE id = r.id;
    END IF;
  END LOOP;
  FOR r IN SELECT id, abbreviation FROM universities ORDER BY name, id LOOP
    v := lower(regexp_replace(coalesce(r.abbreviation, ''), '[^A-Za-z0-9]', '', 'g'));
    IF v ~ '^[a-z][a-z0-9]{1,5}$' AND NOT EXISTS (SELECT 1 FROM universities WHERE code = v) THEN
      UPDATE universities SET code = v WHERE id = r.id;
    END IF;
  END LOOP;
END;
$$;

-- ── Old codes keep working ───────────────────────────────────────────────
-- No policies: read only through the function below, written only by the trigger.
CREATE TABLE organization_code_aliases (
  code text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE organization_code_aliases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON organization_code_aliases FROM PUBLIC, anon, authenticated;

-- The current code for an old one, or NULL. For signed-in people only: the
-- page it leads to still decides what they may see.
CREATE FUNCTION current_organization_code(p_old_code text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.code FROM organization_code_aliases a JOIN organizations o ON o.id = a.organization_id
   WHERE a.code = lower(btrim(p_old_code)) AND auth.uid() IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION current_organization_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION current_organization_code(text) TO authenticated;

CREATE FUNCTION organizations_keep_old_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.code IS DISTINCT FROM OLD.code THEN
    DELETE FROM organization_code_aliases WHERE code = NEW.code;  -- taking an old code of its own back
    IF OLD.code IS NOT NULL THEN
      INSERT INTO organization_code_aliases (code, organization_id) VALUES (OLD.code, NEW.id)
      ON CONFLICT (code) DO UPDATE SET organization_id = EXCLUDED.organization_id, created_at = now();
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION organizations_keep_old_code() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER organizations_keep_old_code
  AFTER UPDATE OF code ON organizations
  FOR EACH ROW EXECUTE FUNCTION organizations_keep_old_code();

-- ── Building a chapter's code ────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.generate_organization_code(
  p_org_id uuid,
  p_org_name text,
  p_parent_organization_id uuid,
  p_university_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent text;
  v_first text;
  v_school text;
  v_second text;
  v_base text;
  v_code text;
  v_n int := 1;
BEGIN
  SELECT code, name INTO v_first, v_parent FROM parent_organizations WHERE id = p_parent_organization_id;
  SELECT code, abbreviation INTO v_second, v_school FROM universities WHERE id = p_university_id;

  -- No assigned national code yet: fall back to the initials, as before
  IF v_first IS NULL AND v_parent IS NOT NULL THEN
    v_parent := regexp_replace(v_parent, ',?\s+(inc|incorporated|llc|ltd|corp|corporation|co)\.?$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+international$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+(national|international)?\s*(fraternity|sorority|society)$', '', 'i');
    v_first := name_initials(v_parent);
  END IF;
  -- No assigned school code yet: its abbreviation, else the chapter's initials
  IF v_second IS NULL THEN
    v_second := left(lower(regexp_replace(coalesce(v_school, ''), '[^A-Za-z0-9]', '', 'g')), 6);
    IF v_second = '' THEN
      v_second := left(name_initials(p_org_name), 6);
    END IF;
  END IF;
  v_first := coalesce(v_first, '');

  v_base := CASE
    WHEN v_first <> '' AND v_second <> '' THEN v_first || '-' || v_second
    WHEN v_second <> '' THEN v_second
    WHEN v_first <> '' THEN v_first
    ELSE 'org'
  END;
  v_base := left(v_base, 24);
  v_code := v_base;

  -- Taken, too short, another chapter's old code, or a real top-level page: add a number
  WHILE length(v_code) < 2
     OR v_code IN ('home', 'login', 'claim', 'invite', 'api', 'national', 'join',
                   'platform-admin', 'reset-password', 'update-password')
     OR EXISTS (SELECT 1 FROM organizations WHERE code = v_code AND id IS DISTINCT FROM p_org_id)
     OR EXISTS (SELECT 1 FROM organization_code_aliases
                 WHERE code = v_code AND organization_id IS DISTINCT FROM p_org_id)
  LOOP
    v_n := v_n + 1;
    v_code := v_base || '-' || v_n;
  END LOOP;
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION public.generate_organization_code(uuid, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- A code typed in by hand may not be another chapter's old code, or old
-- links to that chapter would start landing here.
CREATE OR REPLACE FUNCTION public.organizations_set_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL OR btrim(NEW.code) = '' THEN
    NEW.code := generate_organization_code(
      NEW.id, NEW.name, NEW.parent_organization_id, NEW.university_id
    );
  ELSE
    NEW.code := lower(btrim(NEW.code));
    IF EXISTS (SELECT 1 FROM organization_code_aliases
                WHERE code = NEW.code AND organization_id IS DISTINCT FROM NEW.id) THEN
      RAISE EXCEPTION 'That code used to belong to another chapter and still redirects to it.'
        USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.organizations_set_code() FROM PUBLIC, anon, authenticated;

-- Chapters whose national and school both have a code move to the new
-- form now (sn-mit becomes snu-mit); the old code redirects. Others keep
-- theirs until a platform admin assigns the missing part and rebuilds it.
DO $$
DECLARE r record; v text;
BEGIN
  FOR r IN SELECT o.id, o.name, o.code, o.parent_organization_id, o.university_id
             FROM organizations o
             JOIN parent_organizations p ON p.id = o.parent_organization_id AND p.code IS NOT NULL
             JOIN universities u ON u.id = o.university_id AND u.code IS NOT NULL
            ORDER BY o.created_at NULLS LAST, o.id
  LOOP
    v := generate_organization_code(r.id, r.name, r.parent_organization_id, r.university_id);
    IF v <> r.code THEN
      UPDATE organizations SET code = v WHERE id = r.id;
    END IF;
  END LOOP;
END;
$$;

-- Rebuild one chapter's code from its national and school, on a platform
-- admin's request. Returns the new code.
CREATE FUNCTION rebuild_organization_code(p_org_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o organizations%ROWTYPE; v text;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can do this';
  END IF;
  SELECT * INTO o FROM organizations WHERE id = p_org_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such chapter'; END IF;
  v := generate_organization_code(o.id, o.name, o.parent_organization_id, o.university_id);
  IF v <> o.code THEN
    UPDATE organizations SET code = v WHERE id = o.id;
  END IF;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION rebuild_organization_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rebuild_organization_code(uuid) TO authenticated;
