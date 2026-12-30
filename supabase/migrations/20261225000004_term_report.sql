-- Phase 26.5: the semester report. One read-only summary of a term for a
-- group: members, officers, requirements, logged hours, events and
-- attendance, money, review cases and awards.
--
-- Viewable by the group's admins, its presiding officer and platform
-- admins. The presiding officer and platform admins cannot read every
-- underlying row themselves, so the report is built here and returns
-- only totals and titles: no member's individual record. Anyone else
-- gets NULL.

-- ── Who was a member, and in what standing, on a given day ───────────────────
-- group_memberships keeps only today's status, so a report on an earlier
-- term could not say who the members were then. From this migration on,
-- every change of status is kept: one row per membership per stretch of
-- time in a status. `ended_on` is the first day NOT in that status.
-- Nothing is known about the time before this migration: existing
-- memberships start their history on the day it runs.

CREATE TABLE IF NOT EXISTS membership_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES group_memberships(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  status_id uuid REFERENCES status_definitions(id) ON DELETE SET NULL,
  started_on date NOT NULL,
  ended_on date,
  CHECK (ended_on IS NULL OR ended_on >= started_on)
);
CREATE INDEX IF NOT EXISTS membership_status_history_group_idx
  ON membership_status_history (group_id, started_on);
CREATE UNIQUE INDEX IF NOT EXISTS membership_status_history_open_key
  ON membership_status_history (membership_id) WHERE ended_on IS NULL;

ALTER TABLE membership_status_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS membership_status_history_select ON membership_status_history;
CREATE POLICY membership_status_history_select ON membership_status_history FOR SELECT
  USING (group_id IN (SELECT get_my_admin_group_ids()));
-- written only by the trigger below
REVOKE ALL ON membership_status_history FROM anon, authenticated;
GRANT SELECT ON membership_status_history TO authenticated;

CREATE OR REPLACE FUNCTION track_membership_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := group_today(NEW.group_id);
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status_id IS NOT DISTINCT FROM OLD.status_id
     AND NEW.ended_at IS NOT DISTINCT FROM OLD.ended_at THEN
    RETURN NEW;
  END IF;
  -- close the stretch that was open (a change on its first day leaves no trace of it)
  DELETE FROM membership_status_history
   WHERE membership_id = NEW.id AND ended_on IS NULL AND started_on = v_today;
  UPDATE membership_status_history SET ended_on = v_today
   WHERE membership_id = NEW.id AND ended_on IS NULL;
  IF NEW.ended_at IS NULL THEN
    INSERT INTO membership_status_history (membership_id, group_id, person_id, status_id, started_on)
    VALUES (NEW.id, NEW.group_id, NEW.person_id, NEW.status_id, v_today);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION track_membership_status() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS group_memberships_track_status ON group_memberships;
CREATE TRIGGER group_memberships_track_status
  AFTER INSERT OR UPDATE OF status_id, ended_at ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION track_membership_status();

-- Existing memberships: their history starts today, in today's status.
INSERT INTO membership_status_history (membership_id, group_id, person_id, status_id, started_on)
SELECT gm.id, gm.group_id, gm.person_id, gm.status_id, group_today(gm.group_id)
FROM group_memberships gm
WHERE gm.ended_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM membership_status_history h WHERE h.membership_id = gm.id);

-- ── The report ───────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION can_view_term_report(p_group_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_group_id IN (SELECT get_my_admin_group_ids())
      OR p_group_id IN (SELECT get_my_presiding_group_ids())
      OR is_platform_admin()
$$;
REVOKE ALL ON FUNCTION can_view_term_report(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_view_term_report(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION get_term_report(p_group_id uuid, p_term_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term terms%ROWTYPE;
  v_as_of date;
  v_known boolean;
BEGIN
  IF NOT can_view_term_report(p_group_id) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_term FROM terms WHERE id = p_term_id AND group_id = p_group_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- The roster is read as of the term's last day, or today while it runs.
  v_as_of := least(v_term.ends_on, group_today(p_group_id));
  -- Was anything recorded for this group by then?
  v_known := EXISTS (
    SELECT 1 FROM membership_status_history h
    WHERE h.group_id = p_group_id AND h.started_on <= v_as_of);

  RETURN jsonb_build_object(
    'term', jsonb_build_object(
      'id', v_term.id, 'name', v_term.name,
      'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on),

    -- The members as of that day, by standing: current members only, so
    -- alumni and expelled members are left out. Someone who is an alumnus
    -- today still counts in a term when they were active.
    'members_as_of', v_as_of,
    'members_known', v_known,
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object('status', x.name, 'count', x.n) ORDER BY x.n DESC, x.name)
      FROM (
        SELECT coalesce(sd.name, 'No status') AS name, count(DISTINCT h.person_id) AS n
        FROM membership_status_history h
        LEFT JOIN status_definitions sd ON sd.id = h.status_id
        WHERE h.group_id = p_group_id
          AND h.started_on <= v_as_of
          AND (h.ended_on IS NULL OR h.ended_on > v_as_of)
          AND coalesce(sd.slug, '') NOT IN ('alumni', 'alumni_brother', 'expelled')
        GROUP BY 1
      ) x), '[]'::jsonb),
    -- For a term before the roster was recorded: how many people had
    -- requirements that term, which is the nearest thing known.
    'members_with_requirements', (
      SELECT count(DISTINCT a.person_id)
      FROM requirement_assignments a
      JOIN requirements r ON r.id = a.requirement_id
      WHERE r.group_id = p_group_id AND r.term_id = p_term_id
        AND r.stage = 'published' AND a.voided_at IS NULL),

    'officers', coalesce((
      SELECT jsonb_agg(jsonb_build_object('title', x.title, 'names', x.names)
                       ORDER BY x.display_order NULLS LAST, x.title)
      FROM (
        SELECT p.title, p.display_order, jsonb_agg(pe.full_name ORDER BY pe.full_name) AS names
        FROM position_assignments pa
        JOIN positions p ON p.id = pa.position_id
        JOIN persons pe ON pe.id = pa.person_id
        WHERE pa.group_id = p_group_id AND pa.term_id = p_term_id
        GROUP BY p.id, p.title, p.display_order
      ) x), '[]'::jsonb),

    -- Published requirements of the term; people who left mid-term (voided) are not counted.
    'requirements', coalesce((
      SELECT jsonb_agg(to_jsonb(x) ORDER BY x.title)
      FROM (
        SELECT r.id, r.title, r.kind, r.quota_unit, r.quota_target,
               count(a.id) AS assigned,
               count(a.id) FILTER (WHERE a.status = 'complete') AS finished,
               count(a.id) FILTER (WHERE a.status = 'waived') AS excused,
               count(a.id) FILTER (WHERE a.status IN ('pending', 'submitted')) AS unfinished,
               coalesce(sum(a.progress) FILTER (WHERE r.kind = 'quota'), 0) AS logged
        FROM requirements r
        LEFT JOIN requirement_assignments a ON a.requirement_id = r.id AND a.voided_at IS NULL
        WHERE r.group_id = p_group_id AND r.term_id = p_term_id
          AND r.stage = 'published' AND r.is_active
        GROUP BY r.id
      ) x), '[]'::jsonb),

    -- Events of the term by category, with attendance where it was taken.
    -- Only events that have started: while the term runs, the ones still
    -- ahead have not been held.
    'events', coalesce((
      SELECT jsonb_agg(to_jsonb(x) ORDER BY x.events DESC, x.category)
      FROM (
        SELECT coalesce(c.name, 'Other') AS category,
               count(*) AS events,
               count(*) FILTER (WHERE e.present > 0) AS with_attendance,
               coalesce(sum(e.present), 0) AS present_total
        FROM (
          SELECT ev.id, ev.category_id,
                 (SELECT count(*) FROM event_attendance ea
                  WHERE ea.event_id = ev.id AND ea.status = 'present') AS present
          FROM events ev
          WHERE ev.group_id = p_group_id
            AND ev.starts_at <= now()
            AND (ev.term_id = p_term_id
                 OR (ev.term_id IS NULL
                     AND ev.starts_at::date BETWEEN v_term.starts_on AND v_term.ends_on))
        ) e
        LEFT JOIN event_categories c ON c.id = e.category_id
        GROUP BY 1
      ) x), '[]'::jsonb),

    -- Money in cents. The budget is the approved or ratified one for the term.
    'money', jsonb_build_object(
      'budget_cents', (
        SELECT round(coalesce(sum(li.amount), 0) * 100)::bigint
        FROM budgets b
        JOIN budget_proposals bp ON bp.budget_id = b.id
        JOIN budget_line_items li ON li.proposal_id = bp.id
        WHERE b.group_id = p_group_id AND b.term_id = p_term_id
          AND b.status IN ('approved', 'ratified')),
      'has_budget', EXISTS (
        SELECT 1 FROM budgets b
        WHERE b.group_id = p_group_id AND b.term_id = p_term_id
          AND b.status IN ('approved', 'ratified')),
      'spent_cents', (
        SELECT round(coalesce(sum(r.amount), 0) * 100)::bigint FROM reimbursements r
        WHERE r.group_id = p_group_id AND r.term_id = p_term_id
          AND r.status IN ('approved', 'reimbursed', 'credited')),
      'waiting_cents', (
        SELECT round(coalesce(sum(r.amount), 0) * 100)::bigint FROM reimbursements r
        WHERE r.group_id = p_group_id AND r.term_id = p_term_id AND r.status = 'submitted'),
      'requests', (
        SELECT count(*) FROM reimbursements r
        WHERE r.group_id = p_group_id AND r.term_id = p_term_id)),

    'review', jsonb_build_object(
      'opened', (SELECT count(*) FROM requirement_review_cases c
                 WHERE c.group_id = p_group_id AND c.term_id = p_term_id),
      'still_open', (SELECT count(*) FROM requirement_review_cases c
                     WHERE c.group_id = p_group_id AND c.term_id = p_term_id
                       AND c.status <> 'closed')),

    -- Awards are recorded by year: those of the calendar years the term touches.
    'awards', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'name', t.name, 'source', t.source, 'year', a.year,
               'recipient', pe.full_name)
             ORDER BY a.year DESC, t.name, pe.full_name)
      FROM awards a
      JOIN award_types t ON t.id = a.award_type_id
      LEFT JOIN persons pe ON pe.id = a.person_id
      WHERE a.group_id = p_group_id
        AND a.year BETWEEN extract(year FROM v_term.starts_on)::int
                       AND extract(year FROM v_term.ends_on)::int), '[]'::jsonb)
  );
END;
$$;
REVOKE ALL ON FUNCTION get_term_report(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_term_report(uuid, uuid) TO authenticated, service_role;
