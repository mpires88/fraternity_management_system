-- Phase 26.1: campus involvement. What a member does outside the chapter:
-- an organization they belong to, with or without a position in it, and
-- the dates ("Chess Club, Sep 2024 to May 2026"; "Class Council,
-- Secretary, Sep 2025 to now").
--
-- Rows belong to the person (platform-level, like addresses), so they
-- follow a person across groups. Anyone who can see the person can read
-- them; the person writes their own, and an admin who may edit the
-- profile can too (for members who never sign in).

CREATE TABLE IF NOT EXISTS person_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  organization text NOT NULL CHECK (length(btrim(organization)) BETWEEN 1 AND 120),
  -- the position held; NULL = a member with no position
  role text CHECK (role IS NULL OR length(btrim(role)) BETWEEN 1 AND 120),
  -- month precision: both are stored as the first day of a month
  started_on date NOT NULL,
  -- NULL = still involved
  ended_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT person_activities_dates_check CHECK (ended_on IS NULL OR ended_on >= started_on)
);

CREATE INDEX IF NOT EXISTS person_activities_person_idx ON person_activities (person_id);

ALTER TABLE person_activities ENABLE ROW LEVEL SECURITY;

-- Same audience as the person's profile: the subquery runs under the
-- caller's own persons policy.
DROP POLICY IF EXISTS person_activities_select ON person_activities;
CREATE POLICY person_activities_select ON person_activities FOR SELECT
  USING (person_id IN (SELECT id FROM persons));

DROP POLICY IF EXISTS person_activities_insert ON person_activities;
CREATE POLICY person_activities_insert ON person_activities FOR INSERT
  WITH CHECK (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

DROP POLICY IF EXISTS person_activities_update ON person_activities;
CREATE POLICY person_activities_update ON person_activities FOR UPDATE
  USING (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id))
  WITH CHECK (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

DROP POLICY IF EXISTS person_activities_delete ON person_activities;
CREATE POLICY person_activities_delete ON person_activities FOR DELETE
  USING (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

-- An entry never moves to another person.
CREATE OR REPLACE FUNCTION guard_person_activity_write() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.person_id IS DISTINCT FROM OLD.person_id THEN
    RAISE EXCEPTION 'An entry cannot be moved to another person';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION guard_person_activity_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS person_activities_guard ON person_activities;
CREATE TRIGGER person_activities_guard BEFORE UPDATE ON person_activities
  FOR EACH ROW EXECUTE FUNCTION guard_person_activity_write();

GRANT SELECT, INSERT, UPDATE, DELETE ON person_activities TO authenticated;
