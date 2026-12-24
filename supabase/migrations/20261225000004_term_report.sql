-- Phase 26.5: the semester report. One read-only summary of a term for a
-- group: members, officers, requirements, logged hours, events and
-- attendance, money, review cases and awards.
--
-- Viewable by the group's admins, its presiding officer and platform
-- admins. The presiding officer and platform admins cannot read every
-- underlying row themselves, so the report is built here and returns
-- only totals and titles: no member's individual record. Anyone else
-- gets NULL.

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
BEGIN
  IF NOT can_view_term_report(p_group_id) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_term FROM terms WHERE id = p_term_id AND group_id = p_group_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'term', jsonb_build_object(
      'id', v_term.id, 'name', v_term.name,
      'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on),

    -- Who is in the group today, by standing. Not a snapshot of the term.
    -- Current members only: alumni and expelled members are left out.
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object('status', x.name, 'count', x.n) ORDER BY x.n DESC, x.name)
      FROM (
        SELECT coalesce(sd.name, 'No status') AS name, count(DISTINCT gm.person_id) AS n
        FROM group_memberships gm
        LEFT JOIN status_definitions sd ON sd.id = gm.status_id
        WHERE gm.group_id = p_group_id AND gm.ended_at IS NULL
          AND coalesce(sd.slug, '') NOT IN ('alumni', 'alumni_brother', 'expelled')
        GROUP BY 1
      ) x), '[]'::jsonb),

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
