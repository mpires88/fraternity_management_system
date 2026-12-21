-- Short readable address code per organization (user decision 2026-12-20).
-- App URLs become /<code>/<group>/<feature> (e.g. /sn-mit/chapter/requirements)
-- instead of /<parent-slug>/<org-slug>/<group>/<feature>.
--
-- The code is generated once: national initials + the school's abbreviation
-- (falling back to the organization's own initials), made unique with a
-- numeric suffix. A platform admin may change it afterwards; nothing here
-- regenerates it on rename.

ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS code text;

-- Lowercase initials of a name: "Sigma Nu" -> "sn"
CREATE OR REPLACE FUNCTION public.name_initials(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(string_agg(left(w, 1), '' ORDER BY ord), '')
  FROM regexp_split_to_table(
         lower(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9 ]', ' ', 'g')), '\s+'
       ) WITH ORDINALITY AS t(w, ord)
  WHERE w <> '';
$$;

-- SECURITY DEFINER: uniqueness must be checked against every organization,
-- not only the ones the caller's RLS lets them see.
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
  v_school text;
  v_first text;
  v_second text;
  v_base text;
  v_code text;
  v_n int := 1;
BEGIN
  SELECT name INTO v_parent FROM parent_organizations WHERE id = p_parent_organization_id;
  SELECT abbreviation INTO v_school FROM universities WHERE id = p_university_id;

  -- Everyday national name: drop legal endings ("Fraternity, Inc." etc.),
  -- mirroring nationalShortName() in lib/utils/group-names.ts
  IF v_parent IS NOT NULL THEN
    v_parent := regexp_replace(v_parent, ',?\s+(inc|incorporated|llc|ltd|corp|corporation|co)\.?$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+international$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+(national|international)?\s*(fraternity|sorority|society)$', '', 'i');
  END IF;

  v_first := name_initials(v_parent);
  v_second := lower(regexp_replace(coalesce(v_school, ''), '[^A-Za-z0-9]', '', 'g'));
  IF v_second = '' THEN
    v_second := name_initials(p_org_name);
  END IF;

  v_base := CASE
    WHEN v_first <> '' AND v_second <> '' THEN v_first || '-' || v_second
    WHEN v_second <> '' THEN v_second
    WHEN v_first <> '' THEN v_first
    ELSE 'org'
  END;
  v_base := left(v_base, 24);

  v_code := v_base;
  -- Taken, too short, or the name of a real top-level page: add a number
  WHILE length(v_code) < 2
     OR v_code IN ('home', 'login', 'claim', 'invite', 'api', 'national',
                   'platform-admin', 'reset-password', 'update-password')
     OR EXISTS (SELECT 1 FROM organizations WHERE code = v_code AND id IS DISTINCT FROM p_org_id)
  LOOP
    v_n := v_n + 1;
    v_code := v_base || '-' || v_n;
  END LOOP;

  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_organization_code(uuid, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- New organizations get a code automatically (tenant provisioning inserts
-- without one). An explicitly supplied code is kept.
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
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organizations_set_code ON public.organizations;
CREATE TRIGGER organizations_set_code
  BEFORE INSERT OR UPDATE OF code ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.organizations_set_code();

-- Backfill one row at a time so each new code sees the ones before it
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id, name, parent_organization_id, university_id
           FROM organizations WHERE code IS NULL ORDER BY created_at NULLS LAST, id
  LOOP
    UPDATE organizations
       SET code = generate_organization_code(r.id, r.name, r.parent_organization_id, r.university_id)
     WHERE id = r.id;
  END LOOP;
END;
$$;

ALTER TABLE public.organizations ALTER COLUMN code SET NOT NULL;
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_code_format;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_code_format
  CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(code) BETWEEN 2 AND 32);
CREATE UNIQUE INDEX IF NOT EXISTS organizations_code_idx ON public.organizations (code);
