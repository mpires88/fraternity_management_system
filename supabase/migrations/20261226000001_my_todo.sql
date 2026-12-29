-- Phase 27.1: "Waiting on you" — one list of what is waiting on the
-- signed-in person as an officer, admin or committee member, across the
-- features that already exist. A read-only view: nothing is stored, so it
-- cannot fall out of step with the pages where the work is done.
--
-- Each kind uses the same test as the page that does the work (who may
-- verify, excuse, approve, publish…), so a line only shows for someone who
-- can act on it. Returns [] for anyone who is not a member of the group.
--
--   kind             what is waiting                         ref (for the link)
--   verify           a member's submission to check          requirement
--   excuse           an excuse request to answer             requirement
--   reimbursement    a receipt to approve                    —
--   payment          an approved receipt to pay back         —
--   join_request     a request to join to answer             —
--   minutes          minutes of an adjourned meeting to publish   event
--   agenda_request   a request for agenda time to answer     event
--   review_case      a case for the review committee         —
--   change_proposal  a requirement change to decide          requirement
--   issue            an issue assigned to me                 —
--   transition_note  a handover note still to write          —

CREATE OR REPLACE FUNCTION get_my_waiting_items(p_group_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (SELECT get_my_person_id() AS id),
  ok AS (SELECT p_group_id IN (SELECT get_my_group_ids()) AS yes),
  is_admin AS (SELECT p_group_id IN (SELECT get_my_admin_group_ids()) AS yes),
  presides AS (
    SELECT p_group_id IN (SELECT get_my_presiding_group_ids())
        OR p_group_id IN (SELECT get_my_admin_group_ids()) AS yes
  ),
  treasurer AS (
    SELECT p_group_id IN (SELECT get_my_module_admin_group_ids('treasurer')) AS yes
  ),
  items AS (
    -- a member's submission waiting to be checked
    SELECT 'verify' AS kind, ra.id, r.id AS ref, r.title, pe.full_name AS who,
           r.due_at AS due, ra.updated_at AS since
    FROM requirement_assignments ra
    JOIN requirements r ON r.id = ra.requirement_id
    JOIN persons pe ON pe.id = ra.person_id
    WHERE r.group_id = p_group_id AND ra.status = 'submitted' AND ra.voided_at IS NULL
      AND ra.person_id IS DISTINCT FROM (SELECT id FROM me)
      AND ((SELECT yes FROM is_admin) OR ra.id IN (SELECT get_my_run_assignment_ids()))

    UNION ALL
    SELECT 'excuse', er.id, r.id, r.title, pe.full_name, r.due_at, er.created_at
    FROM requirement_excuse_requests er
    JOIN requirement_assignments ra ON ra.id = er.assignment_id
    JOIN requirements r ON r.id = ra.requirement_id
    JOIN persons pe ON pe.id = ra.person_id
    WHERE r.group_id = p_group_id AND er.status = 'pending'
      AND er.assignment_id IN (SELECT get_my_excusable_assignment_ids())

    UNION ALL
    -- receipts: the treasurer, or the officer whose budget it is charged to
    SELECT 'reimbursement', re.id, NULL::uuid, re.description, pe.full_name, NULL::timestamptz,
           re.created_at
    FROM reimbursements re
    JOIN persons pe ON pe.id = re.submitted_by
    WHERE re.group_id = p_group_id AND re.status = 'submitted'
      AND re.submitted_by IS DISTINCT FROM (SELECT id FROM me)
      AND ((SELECT yes FROM treasurer)
           OR re.proposal_id IN (
             SELECT bp.id FROM budget_proposals bp
             WHERE bp.position_id IN (SELECT get_my_position_ids())))

    UNION ALL
    SELECT 'payment', re.id, NULL::uuid, re.description, pe.full_name, NULL::timestamptz,
           coalesce(re.approved_at, re.updated_at)
    FROM reimbursements re
    JOIN persons pe ON pe.id = re.submitted_by
    WHERE re.group_id = p_group_id AND re.status = 'approved' AND (SELECT yes FROM treasurer)

    UNION ALL
    SELECT 'join_request', jr.id, NULL::uuid, jr.full_name, NULL::text, NULL::timestamptz,
           jr.created_at
    FROM join_requests jr
    WHERE jr.group_id = p_group_id AND jr.status = 'pending' AND (SELECT yes FROM is_admin)

    UNION ALL
    -- the meeting is over and its minutes are still a draft
    SELECT 'minutes', e.id, e.id, e.title, NULL::text, minutes_due_at(e.id), m.adjourned_at
    FROM meeting_minutes m
    JOIN events e ON e.id = m.event_id
    WHERE e.group_id = p_group_id AND m.status = 'draft' AND m.adjourned_at IS NOT NULL
      AND can_write_minutes(e.id)

    UNION ALL
    SELECT 'agenda_request', mr.id, e.id, mr.title, pe.full_name, e.starts_at, mr.created_at
    FROM meeting_requests mr
    JOIN events e ON e.id = mr.event_id
    JOIN persons pe ON pe.id = mr.person_id
    WHERE e.group_id = p_group_id AND mr.status = 'pending' AND (SELECT yes FROM presides)

    UNION ALL
    SELECT 'review_case', c.id, NULL::uuid, pe.full_name, t.name, NULL::timestamptz, c.opened_at
    FROM requirement_review_cases c
    JOIN persons pe ON pe.id = c.person_id
    JOIN terms t ON t.id = c.term_id
    WHERE c.group_id = p_group_id AND c.status = 'open'
      AND c.person_id IS DISTINCT FROM (SELECT id FROM me)
      AND p_group_id IN (SELECT get_my_review_group_ids())

    UNION ALL
    -- a requirement change: the presiding officer, or a board member who has not voted
    SELECT 'change_proposal', cp.id, r.id, r.title, pe.full_name, NULL::timestamptz, cp.created_at
    FROM requirement_change_proposals cp
    JOIN requirements r ON r.id = cp.requirement_id
    JOIN persons pe ON pe.id = cp.proposed_by
    WHERE cp.group_id = p_group_id AND cp.status = 'pending'
      AND (
        ((cp.approver = 'presiding_officer' OR cp.tied)
          AND p_group_id IN (SELECT get_my_presiding_group_ids()))
        OR (cp.approver = 'exec_board' AND NOT cp.tied
          AND p_group_id IN (SELECT get_my_board_vote_group_ids())
          AND NOT EXISTS (
            SELECT 1 FROM requirement_change_votes v
            WHERE v.proposal_id = cp.id AND v.person_id = (SELECT id FROM me)))
      )

    UNION ALL
    SELECT 'issue', i.id, NULL::uuid, i.title, i.priority, NULL::timestamptz, i.created_at
    FROM issues i
    WHERE i.group_id = p_group_id AND i.assigned_to = (SELECT id FROM me)
      AND i.status IN ('open', 'acknowledged', 'in_progress')

    UNION ALL
    -- a handover note not yet written, from 30 days before the term ends
    -- The term's last day is a calendar date. Midday UTC keeps it the same
    -- day in the group's own time zone (midnight UTC is the evening before
    -- anywhere in the Americas).
    SELECT 'transition_note', p.id, NULL::uuid, p.title, t.name,
           (t.ends_on + time '12:00') AT TIME ZONE 'UTC',
           (t.ends_on + time '12:00') AT TIME ZONE 'UTC'
    FROM position_assignments pa
    JOIN positions p ON p.id = pa.position_id
    JOIN terms t ON t.id = pa.term_id
    WHERE pa.group_id = p_group_id AND pa.person_id = (SELECT id FROM me)
      AND can_write_transition_note(pa.position_id, pa.term_id)
      AND t.ends_on <= group_today(p_group_id) + 30
      AND NOT EXISTS (
        SELECT 1 FROM office_transition_notes n
        WHERE n.position_id = pa.position_id AND n.term_id = pa.term_id)
  )
  SELECT coalesce((
    SELECT jsonb_agg(jsonb_build_object(
             'kind', i.kind, 'id', i.id, 'ref', i.ref, 'title', i.title, 'who', i.who,
             'due', i.due, 'since', i.since)
           ORDER BY i.since)
    FROM items i
    WHERE (SELECT yes FROM ok) AND (SELECT id FROM me) IS NOT NULL
  ), '[]'::jsonb)
$$;
REVOKE ALL ON FUNCTION get_my_waiting_items(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_my_waiting_items(uuid) TO authenticated, service_role;
