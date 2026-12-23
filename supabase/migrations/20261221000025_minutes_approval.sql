-- Phase 21.5: approval of the last minutes (decision 10, the Robert's Rules
-- default). At a meeting, the published minutes of earlier meetings of the
-- same kind are approved as read or as corrected; the note-taker records it,
-- no counted vote needed. Approved minutes are locked: they cannot be taken
-- back to a draft, and later corrections are dated notes.

ALTER TABLE meeting_minutes
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  -- the meeting at which they were approved
  ADD COLUMN IF NOT EXISTS approved_at_event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval text CHECK (approval IS NULL OR approval IN ('approved', 'corrected'));

ALTER TABLE meeting_minutes DROP CONSTRAINT IF EXISTS meeting_minutes_approved_published;
ALTER TABLE meeting_minutes ADD CONSTRAINT meeting_minutes_approved_published
  CHECK (approved_at IS NULL OR (status = 'published' AND approval IS NOT NULL));

-- Dated corrections to a set of minutes: those made when it was approved,
-- and any recorded afterwards.
CREATE TABLE IF NOT EXISTS meeting_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  -- the meeting at which the correction was made, when it was made at one
  made_at_event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  -- made as part of the approval (undone with it)
  at_approval boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meeting_corrections_event_idx ON meeting_corrections (event_id, created_at);

ALTER TABLE meeting_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meeting_corrections FROM anon, authenticated;
GRANT ALL ON meeting_corrections TO service_role;

-- Approved minutes are locked.
CREATE OR REPLACE FUNCTION meeting_minutes_lock_approved()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.approved_at IS NOT NULL AND NEW.approved_at IS NOT NULL
     AND (NEW.status IS DISTINCT FROM OLD.status
          OR NEW.called_to_order_at IS DISTINCT FROM OLD.called_to_order_at
          OR NEW.adjourned_at IS DISTINCT FROM OLD.adjourned_at
          OR NEW.roll_call_at IS DISTINCT FROM OLD.roll_call_at) THEN
    RAISE EXCEPTION 'These minutes are approved and can no longer be changed. Record a correction instead'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS meeting_minutes_lock_approved ON meeting_minutes;
CREATE TRIGGER meeting_minutes_lock_approved
  BEFORE UPDATE ON meeting_minutes
  FOR EACH ROW EXECUTE FUNCTION meeting_minutes_lock_approved();

-- The caller writes the draft minutes of a meeting that has started.
CREATE OR REPLACE FUNCTION assert_approving_meeting(p_at_event_id uuid)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM assert_minutes_writer(p_at_event_id);
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m
    WHERE m.event_id = p_at_event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION assert_approving_meeting(uuid) FROM PUBLIC;

-- Records, at meeting p_at_event_id, that the minutes of p_event_id were
-- approved: as read, or as corrected with the corrections given.
CREATE OR REPLACE FUNCTION approve_minutes(
  p_at_event_id uuid, p_event_id uuid, p_corrections text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_corrections text := nullif(btrim(coalesce(p_corrections, '')), '');
  v_rows int;
BEGIN
  PERFORM assert_approving_meeting(p_at_event_id);
  IF char_length(coalesce(v_corrections, '')) > 2000 THEN
    RAISE EXCEPTION 'Keep the corrections to 2000 characters' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM events a JOIN events e
      ON e.group_id = a.group_id AND e.category_id = a.category_id AND e.starts_at < a.starts_at
    WHERE a.id = p_at_event_id AND e.id = p_event_id
  ) THEN
    RAISE EXCEPTION 'Those are not the minutes of an earlier meeting of this kind' USING ERRCODE = '22023';
  END IF;
  UPDATE meeting_minutes
  SET approved_at = now(), approved_by = v_me, approved_at_event_id = p_at_event_id,
      approval = CASE WHEN v_corrections IS NULL THEN 'approved' ELSE 'corrected' END
  WHERE event_id = p_event_id AND status = 'published' AND approved_at IS NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'Those minutes are not published, or are already approved' USING ERRCODE = '22023';
  END IF;
  IF v_corrections IS NOT NULL THEN
    INSERT INTO meeting_corrections (event_id, body, made_at_event_id, at_approval, created_by)
    VALUES (p_event_id, v_corrections, p_at_event_id, true, v_me);
  END IF;
END $$;

REVOKE ALL ON FUNCTION approve_minutes(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION approve_minutes(uuid, uuid, text) TO authenticated;

-- Takes an approval back, while the minutes of the meeting that gave it are
-- still a draft (recorded by mistake).
CREATE OR REPLACE FUNCTION unapprove_minutes(p_at_event_id uuid, p_event_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows int;
BEGIN
  PERFORM assert_approving_meeting(p_at_event_id);
  UPDATE meeting_minutes
  SET approved_at = NULL, approved_by = NULL, approved_at_event_id = NULL, approval = NULL
  WHERE event_id = p_event_id AND approved_at_event_id = p_at_event_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'Those minutes were not approved at this meeting' USING ERRCODE = '22023';
  END IF;
  DELETE FROM meeting_corrections
  WHERE event_id = p_event_id AND made_at_event_id = p_at_event_id AND at_approval;
END $$;

REVOKE ALL ON FUNCTION unapprove_minutes(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION unapprove_minutes(uuid, uuid) TO authenticated;

-- A correction found after approval: a dated note, the minutes stay as they are.
CREATE OR REPLACE FUNCTION add_minutes_correction(p_event_id uuid, p_body text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_body text := btrim(coalesce(p_body, ''));
BEGIN
  IF NOT can_write_minutes(p_event_id) THEN
    RAISE EXCEPTION 'Only the people who take the minutes of this meeting can do that'
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m WHERE m.event_id = p_event_id AND m.approved_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'These minutes are not approved yet: correct them directly' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_body) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Write the correction, in up to 2000 characters' USING ERRCODE = '22023';
  END IF;
  INSERT INTO meeting_corrections (event_id, body, created_by)
  VALUES (p_event_id, v_body, get_my_person_id());
END $$;

REVOKE ALL ON FUNCTION add_minutes_correction(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_minutes_correction(uuid, text) TO authenticated;

-- Approval as the viewer may see it:
--   for readers of this meeting's minutes: whether and when they were
--   approved, and their corrections;
--   approved_here: the minutes approved at this meeting (part of its record);
--   to_approve: for whoever writes this meeting's draft, the published
--   minutes of earlier meetings of this kind still waiting.
CREATE OR REPLACE FUNCTION get_minutes_approval(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e events;
  m meeting_minutes;
  v_write boolean;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN RETURN NULL; END IF;
  v_write := can_write_minutes(p_event_id);
  IF NOT (v_write OR can_read_minutes(p_event_id)) THEN RETURN NULL; END IF;
  SELECT * INTO m FROM meeting_minutes WHERE event_id = p_event_id;
  RETURN jsonb_build_object(
    'approved_at', m.approved_at,
    'approval', m.approval,
    'approved_at_event', (
      SELECT jsonb_build_object('id', a.id, 'title', a.title, 'starts_at', a.starts_at)
      FROM events a WHERE a.id = m.approved_at_event_id),
    'corrections', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', c.id, 'body', c.body, 'created_at', c.created_at,
               'at_approval', c.at_approval, 'by_name', p.full_name
             ) ORDER BY c.created_at, c.id)
      FROM meeting_corrections c LEFT JOIN persons p ON p.id = c.created_by
      WHERE c.event_id = p_event_id
    ), '[]'::jsonb),
    'approved_here', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'event_id', x.id, 'title', x.title, 'starts_at', x.starts_at,
               'approval', mm.approval,
               'corrections', (SELECT string_agg(c.body, E'\n' ORDER BY c.created_at)
                               FROM meeting_corrections c
                               WHERE c.event_id = x.id AND c.made_at_event_id = p_event_id AND c.at_approval)
             ) ORDER BY x.starts_at)
      FROM meeting_minutes mm JOIN events x ON x.id = mm.event_id
      WHERE mm.approved_at_event_id = p_event_id
    ), '[]'::jsonb),
    'to_approve', CASE WHEN v_write AND coalesce(m.status, 'draft') = 'draft' THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('event_id', x.id, 'title', x.title, 'starts_at', x.starts_at)
                       ORDER BY x.starts_at)
      FROM events x JOIN meeting_minutes mm ON mm.event_id = x.id
      WHERE x.group_id = e.group_id AND x.category_id = e.category_id AND x.starts_at < e.starts_at
        AND mm.status = 'published' AND mm.approved_at IS NULL
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END $$;

REVOKE ALL ON FUNCTION get_minutes_approval(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_minutes_approval(uuid) TO authenticated;
