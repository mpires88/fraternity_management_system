-- Phase 26.2: awards. Each group keeps its own list of award names
-- (from the chapter itself or from national) and records who received
-- one and in which year. The recipient is a member, or the group itself.
--
-- Who may give awards: the group's admins and its presiding officer,
-- plus the holders of any office the admins switch on
-- (positions.can_give_awards). Everyone in the group can read them.

ALTER TABLE positions ADD COLUMN IF NOT EXISTS can_give_awards boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION get_my_award_group_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT get_my_admin_group_ids()
  UNION
  SELECT p.group_id FROM positions p
  WHERE (p.is_presiding_officer IS TRUE OR p.can_give_awards)
    AND p.id IN (SELECT get_my_position_ids())
$$;
REVOKE ALL ON FUNCTION get_my_award_group_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_my_award_group_ids() TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS award_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  -- who gives it: the group itself, or national
  source text NOT NULL DEFAULT 'chapter' CHECK (source IN ('chapter', 'national')),
  description text CHECK (description IS NULL OR length(description) <= 500),
  -- retired names stay for the awards already given
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS award_types_group_name_key
  ON award_types (group_id, lower(btrim(name)));

CREATE TABLE IF NOT EXISTS awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  award_type_id uuid NOT NULL REFERENCES award_types(id) ON DELETE RESTRICT,
  -- NULL = the group itself received it
  person_id uuid REFERENCES persons(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 1850 AND 2200),
  note text CHECK (note IS NULL OR length(note) <= 500),
  recorded_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One of each award per recipient per year.
CREATE UNIQUE INDEX IF NOT EXISTS awards_once_key
  ON awards (award_type_id, year, coalesce(person_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS awards_group_idx ON awards (group_id, year DESC);
CREATE INDEX IF NOT EXISTS awards_person_idx ON awards (person_id);

ALTER TABLE award_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS award_types_select ON award_types;
CREATE POLICY award_types_select ON award_types FOR SELECT
  USING (group_id IN (SELECT get_my_group_ids()));
DROP POLICY IF EXISTS award_types_insert ON award_types;
CREATE POLICY award_types_insert ON award_types FOR INSERT
  WITH CHECK (group_id IN (SELECT get_my_award_group_ids()));
DROP POLICY IF EXISTS award_types_update ON award_types;
CREATE POLICY award_types_update ON award_types FOR UPDATE
  USING (group_id IN (SELECT get_my_award_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_award_group_ids()));
DROP POLICY IF EXISTS award_types_delete ON award_types;
CREATE POLICY award_types_delete ON award_types FOR DELETE
  USING (group_id IN (SELECT get_my_award_group_ids()));

DROP POLICY IF EXISTS awards_select ON awards;
CREATE POLICY awards_select ON awards FOR SELECT
  USING (group_id IN (SELECT get_my_group_ids()));
DROP POLICY IF EXISTS awards_insert ON awards;
CREATE POLICY awards_insert ON awards FOR INSERT
  WITH CHECK (group_id IN (SELECT get_my_award_group_ids()));
DROP POLICY IF EXISTS awards_update ON awards;
CREATE POLICY awards_update ON awards FOR UPDATE
  USING (group_id IN (SELECT get_my_award_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_award_group_ids()));
DROP POLICY IF EXISTS awards_delete ON awards;
CREATE POLICY awards_delete ON awards FOR DELETE
  USING (group_id IN (SELECT get_my_award_group_ids()));

-- Rows stay in their group; an award's name and recipient belong to it.
CREATE OR REPLACE FUNCTION guard_award_type_write() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    RAISE EXCEPTION 'An award name cannot be moved to another group';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION guard_award_type_write() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS award_types_guard ON award_types;
CREATE TRIGGER award_types_guard BEFORE UPDATE ON award_types
  FOR EACH ROW EXECUTE FUNCTION guard_award_type_write();

CREATE OR REPLACE FUNCTION guard_award_write() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.group_id IS DISTINCT FROM OLD.group_id THEN
    RAISE EXCEPTION 'An award cannot be moved to another group';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM award_types t WHERE t.id = NEW.award_type_id AND t.group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That award is not on this group''s list';
  END IF;
  -- any membership counts, past or present: alumni receive awards too
  IF NEW.person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM group_memberships gm
    WHERE gm.person_id = NEW.person_id AND gm.group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That person is not in this group';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION guard_award_write() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS awards_guard ON awards;
CREATE TRIGGER awards_guard BEFORE INSERT OR UPDATE ON awards
  FOR EACH ROW EXECUTE FUNCTION guard_award_write();

GRANT SELECT, INSERT, UPDATE, DELETE ON award_types, awards TO authenticated;
