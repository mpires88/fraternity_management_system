-- Phase 26.3: officer transition notes. The holder of an office leaves a
-- note for whoever holds it next: one note per office per term, kept as a
-- history.
--
--   Write: someone who holds the office for that term, until their access
--          ends. position_assignments.term_end is the first day without
--          access and already includes the handover period, so the note
--          locks when the handover period does.
--   Read:  anyone who holds or has held the office, and the group's admins.
--   Nobody deletes a note, and admins do not edit one.

CREATE TABLE IF NOT EXISTS office_transition_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  position_id uuid NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 20000),
  updated_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (position_id, term_id)
);
CREATE INDEX IF NOT EXISTS office_transition_notes_group_idx ON office_transition_notes (group_id);

-- Do I hold this office for this term, with access still running?
CREATE OR REPLACE FUNCTION can_write_transition_note(p_position_id uuid, p_term_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM position_assignments pa
    WHERE pa.person_id = (SELECT get_my_person_id())
      AND pa.position_id = p_position_id
      AND pa.term_id = p_term_id
      AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
      AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
  )
$$;
REVOKE ALL ON FUNCTION can_write_transition_note(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_write_transition_note(uuid, uuid) TO authenticated, service_role;

-- Am I an admin of the office's group, or have I ever held the office?
CREATE OR REPLACE FUNCTION can_read_transition_notes(p_position_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM positions p
    WHERE p.id = p_position_id
      AND p.group_id IN (SELECT get_my_group_ids())
      AND (
        p.group_id IN (SELECT get_my_admin_group_ids())
        OR EXISTS (
          SELECT 1 FROM position_assignments pa
          WHERE pa.position_id = p.id AND pa.person_id = (SELECT get_my_person_id())
        )
      )
  )
$$;
REVOKE ALL ON FUNCTION can_read_transition_notes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_read_transition_notes(uuid) TO authenticated, service_role;

-- The offices whose notes I may read in a group, and for each the term I
-- may write for right now (the latest, if I hold it for more than one).
CREATE OR REPLACE FUNCTION get_my_transition_offices(p_group_id uuid)
RETURNS TABLE (position_id uuid, title text, writable_term_id uuid, writable_term_name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.title, w.term_id, w.term_name
  FROM positions p
  LEFT JOIN LATERAL (
    SELECT t.id AS term_id, t.name AS term_name
    FROM position_assignments pa
    JOIN terms t ON t.id = pa.term_id
    WHERE pa.position_id = p.id AND can_write_transition_note(p.id, pa.term_id)
    ORDER BY t.starts_on DESC
    LIMIT 1
  ) w ON true
  WHERE p.group_id = p_group_id AND can_read_transition_notes(p.id)
  ORDER BY p.display_order NULLS LAST, p.title
$$;
REVOKE ALL ON FUNCTION get_my_transition_offices(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_my_transition_offices(uuid) TO authenticated, service_role;

ALTER TABLE office_transition_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_transition_notes_select ON office_transition_notes;
CREATE POLICY office_transition_notes_select ON office_transition_notes FOR SELECT
  USING (can_read_transition_notes(position_id));
DROP POLICY IF EXISTS office_transition_notes_insert ON office_transition_notes;
CREATE POLICY office_transition_notes_insert ON office_transition_notes FOR INSERT
  WITH CHECK (can_write_transition_note(position_id, term_id));
DROP POLICY IF EXISTS office_transition_notes_update ON office_transition_notes;
CREATE POLICY office_transition_notes_update ON office_transition_notes FOR UPDATE
  USING (can_write_transition_note(position_id, term_id))
  WITH CHECK (can_write_transition_note(position_id, term_id));
-- no DELETE policy: a note is never removed

-- The office, term and group of a note never change, and the group is the office's own.
CREATE OR REPLACE FUNCTION guard_transition_note_write() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.position_id IS DISTINCT FROM OLD.position_id
    OR NEW.term_id IS DISTINCT FROM OLD.term_id
    OR NEW.group_id IS DISTINCT FROM OLD.group_id
  ) THEN
    RAISE EXCEPTION 'A transition note stays with its office and term';
  END IF;
  SELECT p.group_id INTO STRICT NEW.group_id FROM positions p WHERE p.id = NEW.position_id;
  NEW.updated_by := coalesce(get_my_person_id(), NEW.updated_by);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION guard_transition_note_write() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS office_transition_notes_guard ON office_transition_notes;
CREATE TRIGGER office_transition_notes_guard BEFORE INSERT OR UPDATE ON office_transition_notes
  FOR EACH ROW EXECUTE FUNCTION guard_transition_note_write();

GRANT SELECT, INSERT, UPDATE ON office_transition_notes TO authenticated;
