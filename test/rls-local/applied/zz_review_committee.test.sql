-- Phase 20.10: the review committee. Chapter: admin = person 1, members 2
-- and 3. The Honor Board (cc…e1) is persons 2 and 3. Requirement d1 was due
-- 10 days ago (persons 1 and 2); d2 was due 2 days ago (person 2), inside
-- the 7-day grace period.
\set g1 '''6a000000-0000-0000-0000-000000000001'''
\set p1 '''bb000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
CREATE OR REPLACE FUNCTION t.rcase(p_person uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM requirement_review_cases WHERE person_id = p_person AND group_id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.rstatus(p_person uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT status || '/' || (SELECT count(*) FROM requirement_review_items i WHERE i.case_id = c.id)
  FROM requirement_review_cases c WHERE person_id = p_person AND group_id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.asg(p_req uuid, p_person uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM requirement_assignments WHERE requirement_id = p_req AND person_id = p_person
$$;
CREATE OR REPLACE FUNCTION t.finish(p_req uuid, p_person uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE requirement_assignments SET status = 'complete', completed_at = now() WHERE requirement_id = p_req AND person_id = p_person
$$;
CREATE OR REPLACE FUNCTION t.followup(p_person uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT q.id FROM requirements q WHERE q.review_case_id = t.rcase(p_person)
$$;
CREATE OR REPLACE FUNCTION t.age_case(p_person uuid) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE requirement_review_cases SET waiting_until = now() - interval '1 minute' WHERE id = t.rcase(p_person)
$$;
CREATE OR REPLACE FUNCTION t.grace(n int) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE groups SET settings = jsonb_set(settings, '{general,review_grace_days}', to_jsonb(n)) WHERE id = '6a000000-0000-0000-0000-000000000001'
$$;
CREATE OR REPLACE FUNCTION t.setup_review() RETURNS void LANGUAGE sql AS $$
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type) VALUES
    ('cc000000-0000-0000-0000-0000000000e1','6a000000-0000-0000-0000-000000000001','Honor Board','honor-board','committee');
  INSERT INTO subgroup_members (subgroup_id, person_id) VALUES
    ('cc000000-0000-0000-0000-0000000000e1','bb000000-0000-0000-0000-000000000002'),
    ('cc000000-0000-0000-0000-0000000000e1','bb000000-0000-0000-0000-000000000003');
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}',
    coalesce(settings -> 'general', '{}'::jsonb) || '{"review_committee_subgroup_id":"cc000000-0000-0000-0000-0000000000e1"}'::jsonb)
    WHERE id = '6a000000-0000-0000-0000-000000000001';
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, quota_target, due_at, assign_to, stage, published_at) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','House agreement','task',NULL, now() - interval '10 days','custom','published', now() - interval '30 days'),
    ('8a000000-0000-0000-0000-0000000000d2','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Service hours','quota',10, now() - interval '2 days','custom','published', now() - interval '30 days'),
    ('8a000000-0000-0000-0000-0000000000d3','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','No date','task',NULL, NULL,'custom','published', now() - interval '30 days');
  INSERT INTO requirement_assignments (requirement_id, person_id) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','bb000000-0000-0000-0000-000000000001'),
    ('8a000000-0000-0000-0000-0000000000d1','bb000000-0000-0000-0000-000000000002'),
    ('8a000000-0000-0000-0000-0000000000d2','bb000000-0000-0000-0000-000000000002'),
    ('8a000000-0000-0000-0000-0000000000d3','bb000000-0000-0000-0000-000000000002');
$$;

BEGIN;  -- off until a committee is chosen
INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, due_at, assign_to, stage, published_at) VALUES
  ('8a000000-0000-0000-0000-0000000000d1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','House agreement','task', now() - interval '10 days','custom','published', now() - interval '30 days');
INSERT INTO requirement_assignments (requirement_id, person_id) VALUES ('8a000000-0000-0000-0000-0000000000d1','bb000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 0, 'with no committee chosen nothing is referred');
SELECT t.ok((SELECT count(*) FROM requirement_review_cases) = 0, 'and no case exists');
ROLLBACK;

BEGIN;  -- referral
SELECT t.setup_review();
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 0, 'an outsider cannot run the referral');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(NULL)) = 0, 'a signed-in person cannot run it for every group');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 2, 'past the grace period: one case per member');
SELECT t.ok(t.rstatus(:p2) = 'open/1', 'only the obligation past the grace period is on it');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 0, 'running it again changes nothing');
SELECT t.ok(t.rstatus(:p2) = 'open/1', 'and adds nothing');
-- who sees what
SELECT t.ok((SELECT count(*) FROM requirement_review_cases) = 2, 'a committee member can read the cases (own included, as the member)');
SELECT t.ok(jsonb_array_length(get_review_cases(:g1) -> 'cases') = 1, 'but the committee list leaves out their own');
SELECT t.ok((get_review_cases(:g1) ->> 'can_decide')::boolean, 'a committee member may decide');
SELECT t.ok(jsonb_array_length(get_my_review_cases(:g1) -> 'cases') = 1, 'the member sees their own case');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'no_action', 'Fine by me')$$) = -1, 'nobody decides their own case');
SELECT t.ok(t.rows($$UPDATE requirement_review_cases SET status = 'closed' RETURNING 1$$) <= 0, 'cases cannot be written directly');
SELECT t.ok(t.rows($$DELETE FROM requirement_review_items RETURNING 1$$) <= 0, 'nor their items');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(jsonb_array_length(get_review_cases(:g1) -> 'cases') = 1, 'an admin sees the cases (not their own)');
SELECT t.ok(NOT (get_review_cases(:g1) ->> 'can_decide')::boolean, 'but is not on the committee');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'no_action', 'Fine by me')$$) = -1, 'so cannot decide');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok((SELECT count(*) FROM requirement_review_cases) = 0, 'an outsider sees no case');
SELECT t.ok(get_review_cases(:g1) IS NULL, 'and no list');
SELECT t.ok(jsonb_array_length(get_my_review_cases(:g1) -> 'cases') = 0, 'and has none of their own');
ROLLBACK;

BEGIN;  -- grace period setting, and things that are never referred
SELECT t.setup_review();
UPDATE groups SET settings = jsonb_set(settings, '{general,review_grace_days}', '0') WHERE id = :g1;
SELECT t.finish('8a000000-0000-0000-0000-0000000000d1', :p1);
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 1, 'someone who finished is not referred');
SELECT t.ok(t.rstatus(:p2) = 'open/2', 'with no grace period both overdue obligations are on the case; the undated one never is');
ROLLBACK;

BEGIN;  -- decisions
SELECT t.setup_review();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT refer_overdue_requirements(:g1);
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'no_action', ' ')$$) = -1, 'a decision needs a note');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'new_deadline', 'One more week', now() - interval '1 day')$$) = -1, 'a new deadline must be in the future');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'follow_up', 'Fine', now() + interval '7 days', 'payment', 'Late fine', 0)$$) = -1, 'a fine needs an amount');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'status_change', 'Suspended', NULL, NULL, NULL, NULL, gen_random_uuid())$$) = -1, 'a status change needs a status of the group');
-- new deadline, then it runs out
SELECT decide_review_case(t.rcase(:p2), 'new_deadline', 'One more week', now() + interval '7 days');
SELECT t.ok(t.rstatus(:p2) = 'waiting/1', 'a new deadline parks the case');
SELECT t.ok(t.rows($$SELECT decide_review_case(t.rcase('bb000000-0000-0000-0000-000000000002'), 'no_action', 'Again')$$) = -1, 'a parked case cannot be decided again');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 0, 'and is left alone until the date');
SELECT t.age_case(:p2);
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1) WHERE reopened) = 1, 'when the date passes with it still unfinished, the same case comes back');
SELECT t.ok(t.rstatus(:p2) = 'open/1', 'open again, same case');
-- follow-up
SELECT decide_review_case(t.rcase(:p2), 'follow_up', 'Pay the late fine', now() + interval '7 days', 'payment', 'Late fine', 2500);
SELECT t.ok(t.rstatus(:p2) = 'waiting/2', 'a follow-up joins the same case');
SELECT t.ok((SELECT kind = 'payment' AND amount_cents = 2500 AND stage = 'published' AND assign_to = 'custom' FROM requirements WHERE id = t.followup(:p2)), 'it is a published payment of the amount set');
SELECT t.ok((SELECT count(*) FROM requirement_assignments WHERE requirement_id = t.followup(:p2)) = 1, 'for that member only');
SELECT t.ok(t.followup(:p2) IN (SELECT get_my_run_requirement_ids()), 'and the committee runs it');
SELECT t.age_case(:p2);
SELECT refer_overdue_requirements(:g1);
SELECT t.ok(t.rstatus(:p2) = 'open/2', 'an unfinished follow-up returns to the same case, not a new one');
SELECT t.ok((SELECT count(*) FROM requirement_review_cases) = 2, 'still two cases in all');
-- no action closes; a later overdue obligation reopens it
SELECT decide_review_case(t.rcase(:p2), 'no_action', 'Paid in cash at the meeting');
SELECT t.ok(t.rstatus(:p2) = 'closed/2', 'no action closes the case');
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1)) = 0, 'what was already referred is not referred again');
SELECT t.grace(1);
SELECT t.ok((SELECT count(*) FROM refer_overdue_requirements(:g1) WHERE reopened) = 1, 'a different obligation going overdue reopens the member''s case');
SELECT t.ok(t.rstatus(:p2) = 'open/3', 'with the new item on it');
SELECT t.ok(jsonb_array_length(get_review_cases(:g1) -> 'cases' -> 0 -> 'decisions') + jsonb_array_length(get_review_cases(:g1) -> 'cases' -> 1 -> 'decisions') = 3, 'every decision is kept on the case');
ROLLBACK;

BEGIN;  -- status change, and closing by itself
SELECT t.setup_review();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT refer_overdue_requirements(:g1);
SELECT decide_review_case(t.rcase(:p1), 'status_change', 'Suspended until the agreement is signed', NULL, NULL, NULL, NULL, '5a000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rstatus(:p1) = 'closed/1', 'a status change closes the case');
SELECT t.ok((SELECT status_id = '5a000000-0000-0000-0000-000000000002' FROM group_memberships WHERE person_id = :p1 AND group_id = :g1), 'and is applied directly');
SELECT t.finish('8a000000-0000-0000-0000-0000000000d1', :p2);
SELECT refer_overdue_requirements(:g1);
SELECT t.ok(t.rstatus(:p2) = 'closed/1', 'a case with nothing left owed closes by itself');
ROLLBACK;
