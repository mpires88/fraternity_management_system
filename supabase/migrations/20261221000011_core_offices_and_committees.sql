-- Phase 20.6b: core offices and office committees
-- (user decisions 2026-12-21, docs/PLAN.md Phase 20 points 13 and 14).
--
--   * Core offices: President, Vice President, Secretary, Treasurer, New
--     Member Educator, Social Chair, Recruitment Chair, and House Manager
--     only where the group has a house. They cannot be deleted; they can be
--     renamed to what the organization calls them (Commander, Recorder, ...).
--     Which ones a group is expected to have follows its features, never its
--     group type: the four officers always; New Member Educator and
--     Recruitment Chair with `recruitment`; Social Chair with `events`; House
--     Manager with `house`.
--   * A NEW group gets its core offices at setup. An EXISTING group is not
--     touched: its positions may already cover them under other titles, so
--     an admin either points a core office at an existing position or adds
--     it (Settings -> Positions). Nothing is guessed from titles.
--   * A per-office switch, off by default: "has a committee". When on, the
--     office has exactly one committee, led by the office, which stays with
--     it through turnover. Switching it off archives the committee.

-- ── 1. The core list ─────────────────────────────────────────────────────────

ALTER TABLE system_position_roles
  ADD COLUMN IF NOT EXISTS is_core boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_feature text,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 100;

-- The first six were seeded in phase 1; repeated here so the list is whole on
-- any database (a no-op where they exist).
INSERT INTO system_position_roles
  (slug, default_name, is_presiding_officer, is_vice_president, is_treasurer,
   is_secretary, is_house_manager, is_rush_chair, is_required)
VALUES
  ('presiding_officer', 'President', true, false, false, false, false, false, true),
  ('vice_president', 'Vice President', false, true, false, false, false, false, true),
  ('treasurer', 'Treasurer', false, false, true, false, false, false, true),
  ('secretary', 'Secretary', false, false, false, true, false, false, true),
  ('house_manager', 'House Manager', false, false, false, false, true, false, false),
  ('rush_chair', 'Recruitment Chair', false, false, false, false, false, true, false),
  ('new_member_educator', 'New Member Educator', false, false, false, false, false, false, false),
  ('social_chair', 'Social Chair', false, false, false, false, false, false, false)
ON CONFLICT (slug) DO NOTHING;

UPDATE system_position_roles SET default_name = 'Recruitment Chair' WHERE slug = 'rush_chair';

UPDATE system_position_roles r
SET is_core = true, requires_feature = c.feature, display_order = c.ord
FROM (VALUES
  ('presiding_officer', NULL, 10),
  ('vice_president', NULL, 20),
  ('secretary', NULL, 30),
  ('treasurer', NULL, 40),
  ('new_member_educator', 'recruitment', 50),
  ('social_chair', 'events', 60),
  ('rush_chair', 'recruitment', 70),
  ('house_manager', 'house', 80)
) AS c(slug, feature, ord)
WHERE r.slug = c.slug;

-- ── 2. Columns ───────────────────────────────────────────────────────────────

ALTER TABLE positions
  ADD COLUMN IF NOT EXISTS has_committee boolean NOT NULL DEFAULT false;

ALTER TABLE subgroups
  ADD COLUMN IF NOT EXISTS office_position_id uuid REFERENCES positions(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS subgroups_office_position_key
  ON subgroups (office_position_id) WHERE office_position_id IS NOT NULL;

-- ── 3. What may never change on a position ───────────────────────────────────
-- `app.core_office` marks the setup functions below (this transaction only).

CREATE OR REPLACE FUNCTION guard_position_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_signed_in boolean := auth.uid() IS NOT NULL
    AND coalesce(current_setting('app.core_office', true), '') <> '1';
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF v_signed_in AND (
      OLD.is_locked IS TRUE
      OR EXISTS (SELECT 1 FROM system_position_roles r WHERE r.id = OLD.system_role_id AND r.is_core)
    ) THEN
      RAISE EXCEPTION 'A core office cannot be deleted. It can be renamed.'
        USING ERRCODE = '42501';
    END IF;
    -- Its committee, if it has one, is kept as an archived subgroup.
    PERFORM set_config('app.office_committee', '1', true);
    UPDATE subgroups
    SET archived_at = coalesce(archived_at, now()), head_position_id = NULL, office_position_id = NULL
    WHERE office_position_id = OLD.id;
    PERFORM set_config('app.office_committee', '', true);
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF v_signed_in THEN
      NEW.system_role_id := NULL;
      NEW.is_locked := false;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    RAISE EXCEPTION 'A position cannot move to another group' USING ERRCODE = '42501';
  END IF;
  IF v_signed_in AND (
    NEW.system_role_id IS DISTINCT FROM OLD.system_role_id
    OR NEW.is_locked IS DISTINCT FROM OLD.is_locked
  ) THEN
    RAISE EXCEPTION 'Which core office a position is cannot be changed here'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS positions_write_guard ON positions;
CREATE TRIGGER positions_write_guard
  BEFORE INSERT OR UPDATE OR DELETE ON positions
  FOR EACH ROW EXECUTE FUNCTION guard_position_write();

DROP POLICY IF EXISTS positions_update ON positions;
CREATE POLICY positions_update ON positions FOR UPDATE
  USING (group_id IN (SELECT get_my_admin_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

-- ── 4. Core offices: at setup, and by an admin for a group that exists ───────

CREATE OR REPLACE FUNCTION core_role_applies(p_group_id uuid, p_role_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM system_position_roles r, groups g
    WHERE r.id = p_role_id AND g.id = p_group_id AND r.is_core
      AND (r.requires_feature IS NULL
           OR g.features -> r.requires_feature = 'true'::jsonb)
  )
$$;

REVOKE ALL ON FUNCTION core_role_applies(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core_role_applies(uuid, uuid) TO authenticated, service_role;

-- Makes the position for one core role in a group and returns its id.
CREATE OR REPLACE FUNCTION make_core_position(p_group_id uuid, p_role_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role system_position_roles%ROWTYPE;
  v_id uuid;
  v_title text;
  v_slug text;
  v_n int := 1;
  v_exec boolean;
BEGIN
  SELECT * INTO v_role FROM system_position_roles WHERE id = p_role_id AND is_core;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That is not a core office' USING ERRCODE = '22023';
  END IF;
  SELECT id INTO v_id FROM positions WHERE group_id = p_group_id AND system_role_id = p_role_id LIMIT 1;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  v_title := v_role.default_name;
  v_slug := v_role.slug;
  WHILE EXISTS (SELECT 1 FROM positions WHERE group_id = p_group_id AND slug = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := v_role.slug || '_' || v_n;
  END LOOP;
  v_exec := v_role.requires_feature IS NULL;

  PERFORM set_config('app.core_office', '1', true);
  INSERT INTO positions (group_id, title, slug, system_role_id, type, permission_level,
                         officer_selection, is_presiding_officer, is_locked, display_order)
  VALUES (p_group_id, v_title, v_slug, p_role_id,
          CASE WHEN v_exec THEN 'exec' WHEN v_role.slug = 'house_manager' THEN 'house' ELSE 'committee' END,
          CASE WHEN v_exec THEN 'exec' ELSE 'officer' END,
          'elected', coalesce(v_role.is_presiding_officer, false), true, v_role.display_order)
  RETURNING id INTO v_id;
  PERFORM set_config('app.core_office', '', true);
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION make_core_position(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION make_core_position(uuid, uuid) TO service_role;

-- A new group gets every core office that applies to it.
CREATE OR REPLACE FUNCTION groups_make_core_positions()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM system_position_roles WHERE is_core ORDER BY display_order LOOP
    IF core_role_applies(NEW.id, r.id) THEN
      PERFORM make_core_position(NEW.id, r.id);
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS groups_core_positions ON groups;
CREATE TRIGGER groups_core_positions
  AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION groups_make_core_positions();

-- An admin sets up one core office in their group: point it at a position
-- the group already has (p_position_id), or add it (p_position_id NULL).
CREATE OR REPLACE FUNCTION set_core_office(p_group_id uuid, p_role_slug text, p_position_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id uuid;
  v_id uuid;
BEGIN
  IF auth.uid() IS NOT NULL AND p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can set up core offices' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_role_id FROM system_position_roles WHERE slug = p_role_slug AND is_core;
  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'That is not a core office' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM positions WHERE group_id = p_group_id AND system_role_id = v_role_id) THEN
    RAISE EXCEPTION 'That core office is already set up' USING ERRCODE = '23505';
  END IF;

  IF p_position_id IS NULL THEN
    RETURN make_core_position(p_group_id, v_role_id);
  END IF;

  PERFORM set_config('app.core_office', '1', true);
  UPDATE positions p
  SET system_role_id = v_role_id,
      is_locked = true,
      is_presiding_officer = (SELECT coalesce(r.is_presiding_officer, false)
                              FROM system_position_roles r WHERE r.id = v_role_id)
                             OR coalesce(p.is_presiding_officer, false)
  WHERE p.id = p_position_id AND p.group_id = p_group_id AND p.system_role_id IS NULL
  RETURNING p.id INTO v_id;
  PERFORM set_config('app.core_office', '', true);
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'That position is not in this group, or is already a core office'
      USING ERRCODE = '22023';
  END IF;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION set_core_office(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_core_office(uuid, text, uuid) TO authenticated, service_role;

-- ── 5. Office committees ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sync_office_committee()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_name text;
  v_slug text;
  v_n int := 1;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.has_committee IS NOT DISTINCT FROM OLD.has_committee THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND NOT NEW.has_committee THEN
    RETURN NEW;
  END IF;

  PERFORM set_config('app.office_committee', '1', true);
  SELECT id INTO v_id FROM subgroups WHERE office_position_id = NEW.id;

  IF NEW.has_committee THEN
    IF v_id IS NOT NULL THEN
      -- The same committee comes back, with its members and history.
      UPDATE subgroups SET archived_at = NULL, archived_by = NULL, head_position_id = NEW.id
      WHERE id = v_id;
    ELSE
      v_name := NEW.title || ' Committee';
      WHILE EXISTS (SELECT 1 FROM subgroups
                    WHERE group_id = NEW.group_id AND lower(btrim(name)) = lower(btrim(v_name))) LOOP
        v_n := v_n + 1;
        v_name := NEW.title || ' Committee ' || v_n;
      END LOOP;
      v_slug := regexp_replace(regexp_replace(lower(btrim(v_name)), '\s+', '_', 'g'), '[^a-z0-9_]', '', 'g');
      IF v_slug = '' THEN v_slug := 'committee'; END IF;
      v_n := 1;
      WHILE EXISTS (SELECT 1 FROM subgroups WHERE group_id = NEW.group_id AND slug = v_slug) LOOP
        v_n := v_n + 1;
        v_slug := v_slug || '_' || v_n;
      END LOOP;
      INSERT INTO subgroups (group_id, name, slug, subgroup_type, membership_type,
                             head_position_id, office_position_id)
      VALUES (NEW.group_id, v_name, v_slug, 'committee', 'appointed', NEW.id, NEW.id);
    END IF;
  ELSIF v_id IS NOT NULL THEN
    UPDATE subgroups SET archived_at = now(), archived_by = get_my_person_id()
    WHERE id = v_id AND archived_at IS NULL;
  END IF;
  PERFORM set_config('app.office_committee', '', true);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS positions_office_committee ON positions;
CREATE TRIGGER positions_office_committee
  AFTER INSERT OR UPDATE OF has_committee ON positions
  FOR EACH ROW EXECUTE FUNCTION sync_office_committee();

-- The subgroup guard from 20261221000010, plus: an office's committee is tied
-- to the office. Only the switch on the office archives it or brings it back,
-- and it cannot be pointed at another office or lose its lead.
CREATE OR REPLACE FUNCTION guard_subgroup_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_signed_in boolean := auth.uid() IS NOT NULL;
  v_office_sync boolean := coalesce(current_setting('app.office_committee', true), '') = '1';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_signed_in AND coalesce(current_setting('app.making_exec_board', true), '') <> '1' THEN
      IF NEW.subgroup_type = 'exec_board' THEN
        RAISE EXCEPTION 'A group has one executive board, made when the group is set up'
          USING ERRCODE = '42501';
      END IF;
      NEW.is_locked := false;
      NEW.archived_at := NULL;
      NEW.archived_by := NULL;
      IF NOT v_office_sync THEN
        NEW.office_position_id := NULL;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    RAISE EXCEPTION 'A subgroup cannot move to another group' USING ERRCODE = '42501';
  END IF;

  IF OLD.subgroup_type = 'exec_board' AND NEW.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'The executive board is permanent and cannot be archived'
      USING ERRCODE = '42501';
  END IF;

  IF v_office_sync THEN
    RETURN NEW;
  END IF;

  IF v_signed_in THEN
    IF NEW.subgroup_type IS DISTINCT FROM OLD.subgroup_type
       AND 'exec_board' IN (coalesce(OLD.subgroup_type, ''), coalesce(NEW.subgroup_type, '')) THEN
      RAISE EXCEPTION 'The executive board cannot become another kind of subgroup, and no other subgroup can become it'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.is_locked IS DISTINCT FROM OLD.is_locked THEN
      RAISE EXCEPTION 'Whether a subgroup is permanent cannot be changed' USING ERRCODE = '42501';
    END IF;
    IF OLD.is_locked IS TRUE AND NEW.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'A permanent subgroup cannot be archived' USING ERRCODE = '42501';
    END IF;
    IF NEW.office_position_id IS DISTINCT FROM OLD.office_position_id THEN
      RAISE EXCEPTION 'Which office a committee belongs to cannot be changed'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.office_position_id IS NOT NULL AND (
      (NEW.archived_at IS NULL) <> (OLD.archived_at IS NULL)
      OR NEW.head_position_id IS DISTINCT FROM OLD.head_position_id
    ) THEN
      RAISE EXCEPTION 'This committee belongs to an office. Use the "has a committee" switch on the office in Settings.'
        USING ERRCODE = '42501';
    END IF;
    -- Who archived it is recorded, never supplied.
    IF NEW.archived_at IS NOT NULL AND OLD.archived_at IS NULL THEN
      NEW.archived_at := now();
      NEW.archived_by := get_my_person_id();
    ELSIF NEW.archived_at IS NULL THEN
      NEW.archived_by := NULL;
    ELSE
      NEW.archived_at := OLD.archived_at;
      NEW.archived_by := OLD.archived_by;
    END IF;
  END IF;
  RETURN NEW;
END $$;
