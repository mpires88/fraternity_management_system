-- Phase 20.8b: attendance-rate requirements (PLAN decision 10).
--
-- A new requirement kind, `attendance_rate`: "attend at least N% of events
-- in [one category | all events that take attendance] this term". It fills
-- itself in from event attendance (migration 20261221000014).
--
--   * N is stored in `quota_target` (1–100), so the existing rules about
--     changing a published requirement apply to it unchanged.
--   * Only events that have happened count; a member is measured from the
--     day they joined the group; an excused absence is left out of the count.
--   * The assignment's `progress` is the member's rate so far. It is marked
--     complete only once the requirement has closed (its due date, else the
--     end of the term) with the rate met: a rate can still fall until then.

ALTER TABLE requirements DROP CONSTRAINT IF EXISTS requirements_kind_check;
ALTER TABLE requirements ADD CONSTRAINT requirements_kind_check
  CHECK (kind IN ('task', 'payment', 'attendance', 'quota', 'attendance_rate'));

ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS rate_category_id uuid REFERENCES event_categories(id);

ALTER TABLE requirements DROP CONSTRAINT IF EXISTS requirements_rate_target_check;
ALTER TABLE requirements ADD CONSTRAINT requirements_rate_target_check
  CHECK (kind <> 'attendance_rate'
         OR (quota_target IS NOT NULL AND quota_target >= 1 AND quota_target <= 100));

-- Which events count is part of what members were told: it freezes when the
-- requirement is published (after the fix window), like the other rules.
CREATE OR REPLACE FUNCTION guard_requirement_rate_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.kind <> 'attendance_rate' THEN
    NEW.rate_category_id := NULL;
    RETURN NEW;
  END IF;
  IF NEW.rate_category_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM event_categories c
    WHERE c.id = NEW.rate_category_id AND c.group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That event category is not part of this group' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL
     AND OLD.stage = 'published'
     AND NEW.rate_category_id IS DISTINCT FROM OLD.rate_category_id
     AND NOT (OLD.group_id IN (SELECT get_my_admin_group_ids())
              AND OLD.published_at > now() - requirement_fix_window(OLD.group_id)) THEN
    RAISE EXCEPTION 'Once a requirement is published, which events count cannot change'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS requirements_rate_guard ON requirements;
CREATE TRIGGER requirements_rate_guard
  BEFORE INSERT OR UPDATE ON requirements
  FOR EACH ROW EXECUTE FUNCTION guard_requirement_rate_write();

-- ── The count ────────────────────────────────────────────────────────────────

-- The events that count for one member of one requirement, with how the
-- member is marked at each ('present' | 'excused' | 'absent').
CREATE OR REPLACE FUNCTION attendance_rate_events(p_requirement_id uuid, p_person_id uuid)
RETURNS TABLE (event_id uuid, title text, starts_at timestamptz, status text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, e.title, e.starts_at, coalesce(a.status, 'absent')
  FROM requirements r
  JOIN events e ON e.group_id = r.group_id AND e.term_id = r.term_id
  LEFT JOIN event_attendance a ON a.event_id = e.id AND a.person_id = p_person_id
  WHERE r.id = p_requirement_id
    AND r.kind = 'attendance_rate'
    AND coalesce(e.takes_attendance, false)
    AND (r.rate_category_id IS NULL OR e.category_id = r.rate_category_id)
    -- Over: past its end (three hours after the start when no end is set).
    AND coalesce(e.ends_at, e.starts_at + interval '3 hours') <= now()
    AND e.starts_at::date >= coalesce((
      SELECT min(gm.started_at) FROM group_memberships gm
      WHERE gm.group_id = r.group_id AND gm.person_id = p_person_id
    ), '-infinity'::date)
$$;

REVOKE ALL ON FUNCTION attendance_rate_events(uuid, uuid) FROM PUBLIC;

-- counted = events that happened, minus excused absences. With nothing to
-- count the rate is 100: there was nothing to miss.
CREATE OR REPLACE FUNCTION attendance_rate_counts(p_requirement_id uuid, p_person_id uuid)
RETURNS TABLE (counted integer, attended integer, excused integer, percent integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.counted, c.attended, c.excused,
         CASE WHEN c.counted = 0 THEN 100 ELSE floor(100.0 * c.attended / c.counted)::integer END
  FROM (
    SELECT (count(*) FILTER (WHERE x.status <> 'excused'))::integer AS counted,
           (count(*) FILTER (WHERE x.status = 'present'))::integer AS attended,
           (count(*) FILTER (WHERE x.status = 'excused'))::integer AS excused
    FROM attendance_rate_events(p_requirement_id, p_person_id) x
  ) c
$$;

REVOKE ALL ON FUNCTION attendance_rate_counts(uuid, uuid) FROM PUBLIC;

-- Bring the assignments of one requirement (or one member's) up to date.
CREATE OR REPLACE FUNCTION recount_attendance_rate(p_requirement_id uuid, p_person_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r requirements;
  v_closed boolean;
BEGIN
  SELECT * INTO r FROM requirements WHERE id = p_requirement_id;
  IF r.id IS NULL OR r.kind <> 'attendance_rate' THEN
    RETURN;
  END IF;
  -- Closed: past its due date, else past the last day of its term.
  v_closed := now() > coalesce(
    r.due_at,
    (SELECT (t.ends_on + 1)::timestamptz FROM terms t WHERE t.id = r.term_id),
    'infinity'::timestamptz
  );

  PERFORM set_config('app.progress_sync', '1', true);
  UPDATE requirement_assignments ra
  SET progress = c.percent,
      status = CASE WHEN v_closed AND c.percent >= r.quota_target
                         AND ra.status IN ('pending', 'submitted')
                    THEN 'complete' ELSE ra.status END,
      completed_at = CASE WHEN v_closed AND c.percent >= r.quota_target
                               AND ra.status IN ('pending', 'submitted')
                          THEN now() ELSE ra.completed_at END
  FROM requirement_assignments ra2
  CROSS JOIN LATERAL attendance_rate_counts(p_requirement_id, ra2.person_id) c
  WHERE ra2.id = ra.id
    AND ra.requirement_id = p_requirement_id
    AND ra.voided_at IS NULL
    AND (p_person_id IS NULL OR ra.person_id = p_person_id)
    AND (ra.progress IS DISTINCT FROM c.percent
         OR (v_closed AND c.percent >= r.quota_target AND ra.status IN ('pending', 'submitted')));
  PERFORM set_config('app.progress_sync', '', true);
END $$;

REVOKE ALL ON FUNCTION recount_attendance_rate(uuid, uuid) FROM PUBLIC;

-- A mark changed: recount that member on the requirements the event counts for.
CREATE OR REPLACE FUNCTION event_attendance_recount_rates()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.event_id ELSE NEW.event_id END;
  v_person uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.person_id ELSE NEW.person_id END;
  r record;
BEGIN
  FOR r IN
    SELECT q.id FROM events e
    JOIN requirements q ON q.group_id = e.group_id AND q.term_id = e.term_id
    WHERE e.id = v_event AND q.kind = 'attendance_rate' AND q.stage = 'published' AND q.is_active
      AND (q.rate_category_id IS NULL OR q.rate_category_id = e.category_id)
  LOOP
    PERFORM recount_attendance_rate(r.id, v_person);
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS event_attendance_recount_rates ON event_attendance;
CREATE TRIGGER event_attendance_recount_rates
  AFTER INSERT OR UPDATE OR DELETE ON event_attendance
  FOR EACH ROW EXECUTE FUNCTION event_attendance_recount_rates();

-- An event was added, moved, re-categorised or removed: recount everyone on
-- the rate requirements of its group and term.
CREATE OR REPLACE FUNCTION events_recount_rates()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT q.id FROM requirements q
    WHERE q.kind = 'attendance_rate' AND q.stage = 'published' AND q.is_active
      AND (
        (TG_OP <> 'INSERT' AND q.group_id = OLD.group_id AND q.term_id = OLD.term_id)
        OR (TG_OP <> 'DELETE' AND q.group_id = NEW.group_id AND q.term_id = NEW.term_id)
      )
  LOOP
    PERFORM recount_attendance_rate(r.id);
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS events_recount_rates ON events;
CREATE TRIGGER events_recount_rates
  AFTER INSERT OR DELETE OR UPDATE OF starts_at, ends_at, category_id, takes_attendance, term_id
  ON events
  FOR EACH ROW EXECUTE FUNCTION events_recount_rates();

-- A member was just given the requirement: start them at their rate so far.
CREATE OR REPLACE FUNCTION requirement_assignments_start_rate()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM recount_attendance_rate(NEW.requirement_id, NEW.person_id);
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS requirement_assignments_start_rate ON requirement_assignments;
CREATE TRIGGER requirement_assignments_start_rate
  AFTER INSERT ON requirement_assignments
  FOR EACH ROW EXECUTE FUNCTION requirement_assignments_start_rate();

-- Time passing changes a rate with no write (an event ends, a term closes),
-- so the app asks for a recount when someone opens the requirements pages.
CREATE OR REPLACE FUNCTION refresh_attendance_rates(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF p_group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT q.id FROM requirements q
    WHERE q.group_id = p_group_id AND q.kind = 'attendance_rate'
      AND q.stage = 'published' AND q.is_active
  LOOP
    PERFORM recount_attendance_rate(r.id);
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION refresh_attendance_rates(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION refresh_attendance_rates(uuid) TO authenticated;

-- ── Readers ──────────────────────────────────────────────────────────────────

-- One member's count and the events behind it: for the member, the admins
-- and the people who run the requirement.
CREATE OR REPLACE FUNCTION get_attendance_rate_detail(p_assignment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ra requirement_assignments;
  r requirements;
  c record;
BEGIN
  SELECT * INTO ra FROM requirement_assignments WHERE id = p_assignment_id;
  SELECT * INTO r FROM requirements WHERE id = ra.requirement_id;
  IF r.id IS NULL OR r.kind <> 'attendance_rate' OR NOT (
    ra.person_id = (SELECT get_my_person_id())
    OR r.group_id IN (SELECT get_my_admin_group_ids())
    OR r.id IN (SELECT get_my_run_requirement_ids())
  ) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO c FROM attendance_rate_counts(r.id, ra.person_id);
  RETURN jsonb_build_object(
    'counted', c.counted, 'attended', c.attended, 'excused', c.excused,
    'percent', c.percent, 'target', r.quota_target,
    'events', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', x.event_id, 'title', x.title, 'starts_at', x.starts_at, 'status', x.status
             ) ORDER BY x.starts_at DESC)
      FROM attendance_rate_events(r.id, ra.person_id) x
    ), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_attendance_rate_detail(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_attendance_rate_detail(uuid) TO authenticated;

-- Every member's count on one requirement: for admins and the people who run it.
CREATE OR REPLACE FUNCTION get_attendance_rate_summary(p_requirement_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r requirements;
BEGIN
  SELECT * INTO r FROM requirements WHERE id = p_requirement_id;
  IF r.id IS NULL OR r.kind <> 'attendance_rate' OR NOT (
    r.group_id IN (SELECT get_my_admin_group_ids())
    OR r.id IN (SELECT get_my_run_requirement_ids())
  ) THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
             'assignment_id', ra.id, 'person_id', ra.person_id,
             'counted', c.counted, 'attended', c.attended, 'excused', c.excused,
             'percent', c.percent))
    FROM requirement_assignments ra
    CROSS JOIN LATERAL attendance_rate_counts(r.id, ra.person_id) c
    WHERE ra.requirement_id = r.id
  ), '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION get_attendance_rate_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_attendance_rate_summary(uuid) TO authenticated;
