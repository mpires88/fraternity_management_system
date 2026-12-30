-- Phase 27.1: "Waiting on you".
-- Fixture: chapter 6a…01; bb…01 admin + Commander; bb…02 member with the
-- requirement "Dues" (assignment 8b…01); bb…04 admin of group 2; bb…09 outsider.
\set g '''6a000000-0000-0000-0000-000000000001'''
CREATE OR REPLACE FUNCTION pg_temp.kinds(p_group uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(DISTINCT x ->> 'kind', ',' ORDER BY x ->> 'kind'), '')
  FROM jsonb_array_elements(get_my_waiting_items(p_group)) x
$$;
BEGIN;
UPDATE requirement_assignments SET status = 'submitted' WHERE id = '8b000000-0000-0000-0000-000000000001';
INSERT INTO join_requests (group_id, full_name, email) VALUES (:g, 'Old Grad', 'old@test.com');
INSERT INTO issues (group_id, title, reported_by, assigned_to) VALUES
  (:g, 'Leaky tap', 'bb000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002'),
  (:g, 'Fixed already', 'bb000000-0000-0000-0000-000000000001', 'bb000000-0000-0000-0000-000000000002');
UPDATE issues SET status = 'resolved', resolution_note = 'done' WHERE title = 'Fixed already';
INSERT INTO reimbursements (group_id, amount, description, occurred_on, submitted_by) VALUES
  (:g, 12.50, 'Pizza', CURRENT_DATE, 'bb000000-0000-0000-0000-000000000002');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(pg_temp.kinds(:g) = 'issue', 'a member sees only the issue assigned to them');
SELECT t.ok(jsonb_array_length(get_my_waiting_items(:g)) = 1, 'and not the one already resolved');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(pg_temp.kinds(:g) = 'join_request,reimbursement,verify', 'an admin sees the submission, the receipt and the join request');
SELECT t.ok((SELECT x ->> 'who' FROM jsonb_array_elements(get_my_waiting_items(:g)) x WHERE x ->> 'kind' = 'verify') = 'Chapter Member', 'a line says whose it is');
SELECT t.ok((SELECT x ->> 'ref' FROM jsonb_array_elements(get_my_waiting_items(:g)) x WHERE x ->> 'kind' = 'verify') = '8a000000-0000-0000-0000-000000000001', 'and which requirement to open');

SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(get_my_waiting_items(:g) = '[]'::jsonb, 'an admin of another group gets nothing for this one');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(get_my_waiting_items(:g) = '[]'::jsonb, 'an outsider gets nothing');
RESET ROLE;

-- An approved receipt waits on the treasurer to pay it; a decided one drops off.
UPDATE reimbursements SET status = 'approved', approved_by = 'bb000000-0000-0000-0000-000000000001', approved_at = now() WHERE description = 'Pizza';
UPDATE join_requests SET status = 'declined', decided_at = now() WHERE full_name = 'Old Grad';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(pg_temp.kinds(:g) = 'payment,verify', 'once approved the receipt waits to be paid; the answered request is gone');
RESET ROLE;

-- The handover note: from 30 days before the term ends, until it is written.
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(pg_temp.kinds(:g) NOT LIKE '%transition_note%', 'no handover note is asked for early in the term');
RESET ROLE;
UPDATE terms SET starts_on = CURRENT_DATE - 100, ends_on = CURRENT_DATE + 10 WHERE id = '3a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(pg_temp.kinds(:g) LIKE '%transition_note%', 'near the end of the term the officer is asked for one');
SELECT t.ok((SELECT ((i ->> 'due')::timestamptz AT TIME ZONE 'America/Los_Angeles')::date = (SELECT ends_on FROM terms WHERE id = '3a000000-0000-0000-0000-000000000001') FROM jsonb_array_elements(get_my_waiting_items(:g)) i WHERE i ->> 'kind' = 'transition_note'), 'due on the term''s last day, not the evening before');
INSERT INTO office_transition_notes (group_id, position_id, term_id, body) VALUES (:g, '1a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001', 'Notes.');
SELECT t.ok(pg_temp.kinds(:g) NOT LIKE '%transition_note%', 'and not once it is written');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(pg_temp.kinds(:g) = 'issue', 'someone who holds no office is never asked');
RESET ROLE;
ROLLBACK;
