-- Phase 20.6a: permanent subgroups and the executive board
-- (user decisions 2026-12-21, docs/PLAN.md Phase 20 point 12).
--
--   * Subgroups are never deleted and never duplicated. They are archived,
--     and a name is unique within a group, archived ones included.
--   * Every group has one executive board (renamable, may be empty) that
--     cannot be archived or removed.
--   * A subgroup's members are the current holders of the positions an admin
--     ticks (`subgroup_positions`) plus hand-added people, each marked voting
--     or non-voting. Someone there by position always votes.
--   * Only admins create, rename and archive subgroups. Members are managed
--     by admins, or by the holder of the subgroup's head position (not for
--     the executive board, whose membership decides votes), or by the rush
--     chair for a new member class. Before this, any member could do all of it.

-- ── 1. Columns ───────────────────────────────────────────────────────────────

ALTER TABLE subgroups
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES persons(id);

ALTER TABLE subgroup_members
  ADD COLUMN IF NOT EXISTS is_voting boolean NOT NULL DEFAULT true;

-- ── 2. One name per group, archived ones included ────────────────────────────
-- Any duplicates that exist today keep their rows; the later ones get a number.

WITH d AS (
  SELECT id, row_number() OVER (PARTITION BY group_id, lower(btrim(name)) ORDER BY id) AS rn
  FROM subgroups
)
UPDATE subgroups s
SET name = btrim(s.name) || ' (' || d.rn || ')'
FROM d
WHERE d.id = s.id AND d.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS subgroups_group_name_key
  ON subgroups (group_id, lower(btrim(name)));

-- ── 3. The executive board: one per group, made at setup ─────────────────────

CREATE OR REPLACE FUNCTION ensure_executive_board(p_group_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_slug text := 'executive_board';
  v_n int := 1;
BEGIN
  SELECT id INTO v_id FROM subgroups
  WHERE group_id = p_group_id AND subgroup_type = 'exec_board'
  ORDER BY id LIMIT 1;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM subgroups
    WHERE group_id = p_group_id AND lower(btrim(name)) = 'executive board';
    IF v_id IS NOT NULL THEN
      UPDATE subgroups SET subgroup_type = 'exec_board' WHERE id = v_id;
    ELSE
      WHILE EXISTS (SELECT 1 FROM subgroups WHERE group_id = p_group_id AND slug = v_slug) LOOP
        v_n := v_n + 1;
        v_slug := 'executive_board_' || v_n;
      END LOOP;
      -- Tells guard_subgroup_write this insert is the setup one (this
      -- transaction only), also when a signed-in platform admin adds a group.
      PERFORM set_config('app.making_exec_board', '1', true);
      INSERT INTO subgroups (group_id, name, slug, subgroup_type, membership_type, is_locked)
      VALUES (p_group_id, 'Executive Board', v_slug, 'exec_board', 'automatic', true)
      RETURNING id INTO v_id;
      PERFORM set_config('app.making_exec_board', '', true);
    END IF;
  END IF;

  -- A group that somehow had two keeps the first; the others become committees.
  UPDATE subgroups SET subgroup_type = 'committee'
  WHERE group_id = p_group_id AND subgroup_type = 'exec_board' AND id <> v_id;

  UPDATE subgroups SET is_locked = true, archived_at = NULL, archived_by = NULL
  WHERE id = v_id AND (is_locked IS NOT TRUE OR archived_at IS NOT NULL);
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION ensure_executive_board(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ensure_executive_board(uuid) TO service_role;

-- Every group that exists today.
DO $$
DECLARE g record;
BEGIN
  FOR g IN SELECT id FROM groups LOOP
    PERFORM ensure_executive_board(g.id);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS subgroups_one_exec_board
  ON subgroups (group_id) WHERE subgroup_type = 'exec_board';

-- And every group made from now on.
CREATE OR REPLACE FUNCTION groups_make_executive_board()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM ensure_executive_board(NEW.id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS groups_executive_board ON groups;
CREATE TRIGGER groups_executive_board
  AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION groups_make_executive_board();

-- ── 4. What may never change on a subgroup ───────────────────────────────────

CREATE OR REPLACE FUNCTION guard_subgroup_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_signed_in boolean := auth.uid() IS NOT NULL;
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

DROP TRIGGER IF EXISTS subgroups_write_guard ON subgroups;
CREATE TRIGGER subgroups_write_guard
  BEFORE INSERT OR UPDATE ON subgroups
  FOR EACH ROW EXECUTE FUNCTION guard_subgroup_write();

-- ── 5. Members by position ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS subgroup_positions (
  subgroup_id uuid NOT NULL REFERENCES subgroups(id) ON DELETE CASCADE,
  position_id uuid NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
  added_by uuid REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subgroup_id, position_id)
);

CREATE INDEX IF NOT EXISTS idx_subgroup_positions_position ON subgroup_positions (position_id);

ALTER TABLE subgroup_positions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON subgroup_positions TO authenticated;
GRANT ALL ON subgroup_positions TO service_role;

CREATE OR REPLACE FUNCTION guard_subgroup_position_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subgroup subgroups%ROWTYPE;
BEGIN
  SELECT * INTO v_subgroup FROM subgroups WHERE id = NEW.subgroup_id;
  IF NOT EXISTS (
    SELECT 1 FROM positions p WHERE p.id = NEW.position_id AND p.group_id = v_subgroup.group_id
  ) THEN
    RAISE EXCEPTION 'That position belongs to another group' USING ERRCODE = '42501';
  END IF;
  IF auth.uid() IS NOT NULL THEN
    IF v_subgroup.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'This subgroup is archived' USING ERRCODE = '42501';
    END IF;
    NEW.added_by := get_my_person_id();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER subgroup_positions_guard
  BEFORE INSERT ON subgroup_positions
  FOR EACH ROW EXECUTE FUNCTION guard_subgroup_position_write();

-- ── 6. Helpers (SECURITY DEFINER: policies must not query membership tables) ──

-- Subgroups whose member list I may change.
CREATE OR REPLACE FUNCTION get_my_managed_subgroup_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id FROM subgroups s
  WHERE s.group_id IN (SELECT get_my_admin_group_ids())
  UNION
  SELECT s.id FROM subgroups s
  WHERE s.head_position_id IN (SELECT get_my_position_ids())
    AND s.subgroup_type IS DISTINCT FROM 'exec_board'
    AND s.archived_at IS NULL
  UNION
  SELECT s.id FROM subgroups s
  WHERE s.subgroup_type = 'new_member_class'
    AND s.archived_at IS NULL
    AND s.group_id IN (SELECT get_my_module_admin_group_ids('rush'))
$$;

REVOKE ALL ON FUNCTION get_my_managed_subgroup_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_my_managed_subgroup_ids() TO authenticated, service_role;

-- Who is in a subgroup right now: current holders of its ticked positions
-- (always voting) plus hand-added people still in the group. For a signed-in
-- caller only subgroups of their own groups answer.
CREATE OR REPLACE FUNCTION subgroup_current_members(p_subgroup_id uuid)
RETURNS TABLE (person_id uuid, is_voting boolean, via_position boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH sg AS (
    SELECT s.id, s.group_id FROM subgroups s
    WHERE s.id = p_subgroup_id
      AND (auth.uid() IS NULL OR s.group_id IN (SELECT get_my_group_ids()))
  ),
  standing AS (
    SELECT gm.person_id, bool_or(sd.override_can_hold_office IS NOT FALSE) AS may_hold_office
    FROM sg
    JOIN group_memberships gm ON gm.group_id = sg.group_id
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.ended_at IS NULL AND sd.slug <> 'expelled'
    GROUP BY gm.person_id
  ),
  by_position AS (
    SELECT DISTINCT pa.person_id
    FROM sg
    JOIN subgroup_positions sp ON sp.subgroup_id = sg.id
    JOIN position_assignments pa ON pa.position_id = sp.position_id
    JOIN standing st ON st.person_id = pa.person_id AND st.may_hold_office
    WHERE pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id)
  )
  SELECT bp.person_id, true, true FROM by_position bp
  UNION ALL
  SELECT sm.person_id, sm.is_voting, false
  FROM sg
  JOIN subgroup_members sm ON sm.subgroup_id = sg.id
  JOIN standing st ON st.person_id = sm.person_id
  WHERE sm.left_at IS NULL
    AND sm.person_id NOT IN (SELECT bp.person_id FROM by_position bp)
$$;

REVOKE ALL ON FUNCTION subgroup_current_members(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION subgroup_current_members(uuid) TO authenticated, service_role;

-- Subgroups I am a current member of, by hand or by position, archived ones
-- left out. Replaces the version from 20261221000001 (hand-added only).
CREATE OR REPLACE FUNCTION get_my_subgroup_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sm.subgroup_id
  FROM subgroup_members sm
  JOIN subgroups s ON s.id = sm.subgroup_id
  WHERE sm.person_id = (SELECT get_my_person_id())
    AND sm.left_at IS NULL
    AND s.archived_at IS NULL
    AND s.group_id IN (SELECT get_my_group_ids())
  UNION
  SELECT sp.subgroup_id
  FROM subgroup_positions sp
  JOIN subgroups s ON s.id = sp.subgroup_id
  WHERE sp.position_id IN (SELECT get_my_position_ids())
    AND s.archived_at IS NULL
    AND s.group_id IN (SELECT get_my_group_ids())
$$;

-- ── 7. Member rows: who, and what may change ─────────────────────────────────

CREATE OR REPLACE FUNCTION guard_subgroup_member_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subgroup subgroups%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.subgroup_id IS DISTINCT FROM OLD.subgroup_id
       OR NEW.person_id IS DISTINCT FROM OLD.person_id THEN
      RAISE EXCEPTION 'A membership cannot be moved to another subgroup or person'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT * INTO v_subgroup FROM subgroups WHERE id = NEW.subgroup_id;
    IF v_subgroup.archived_at IS NOT NULL THEN
      RAISE EXCEPTION 'This subgroup is archived' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM group_memberships gm
      WHERE gm.group_id = v_subgroup.group_id
        AND gm.person_id = NEW.person_id
        AND gm.ended_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Only members of the group can be added to its subgroups'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS subgroup_members_write_guard ON subgroup_members;
CREATE TRIGGER subgroup_members_write_guard
  BEFORE INSERT OR UPDATE ON subgroup_members
  FOR EACH ROW EXECUTE FUNCTION guard_subgroup_member_write();

-- ── 8. Policies ──────────────────────────────────────────────────────────────

-- No delete policy: a subgroup is archived, never deleted.
DROP POLICY IF EXISTS subgroups_delete ON subgroups;

DROP POLICY IF EXISTS subgroups_insert ON subgroups;
CREATE POLICY subgroups_insert ON subgroups FOR INSERT
  WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

DROP POLICY IF EXISTS subgroups_update ON subgroups;
CREATE POLICY subgroups_update ON subgroups FOR UPDATE
  USING (group_id IN (SELECT get_my_admin_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

DROP POLICY IF EXISTS subgroup_members_insert ON subgroup_members;
CREATE POLICY subgroup_members_insert ON subgroup_members FOR INSERT
  WITH CHECK (subgroup_id IN (SELECT get_my_managed_subgroup_ids()));

DROP POLICY IF EXISTS subgroup_members_update ON subgroup_members;
CREATE POLICY subgroup_members_update ON subgroup_members FOR UPDATE
  USING (subgroup_id IN (SELECT get_my_managed_subgroup_ids()))
  WITH CHECK (subgroup_id IN (SELECT get_my_managed_subgroup_ids()));

CREATE POLICY subgroup_positions_select ON subgroup_positions FOR SELECT
  USING (subgroup_id IN (
    SELECT s.id FROM subgroups s WHERE s.group_id IN (SELECT get_my_group_ids())
  ));

CREATE POLICY subgroup_positions_insert ON subgroup_positions FOR INSERT
  WITH CHECK (subgroup_id IN (
    SELECT s.id FROM subgroups s WHERE s.group_id IN (SELECT get_my_admin_group_ids())
  ));

CREATE POLICY subgroup_positions_delete ON subgroup_positions FOR DELETE
  USING (subgroup_id IN (
    SELECT s.id FROM subgroups s WHERE s.group_id IN (SELECT get_my_admin_group_ids())
  ));
