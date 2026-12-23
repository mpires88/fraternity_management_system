-- Phase 20.5b: change proposals. Builds on t.setup_stage() (draft 8a…d1,
-- published 8a…e1 chaired by person 3, strict program with 8a…f1/f2; all
-- published 3 days ago, so the fix window is over). Person 1 is the admin and
-- holds Commander, made the presiding office here. Persons 11 and 12 are two
-- more members for the board.
CREATE OR REPLACE FUNCTION t.setup_proposals() RETURNS void LANGUAGE sql AS $$
  SELECT t.setup_stage();
  UPDATE positions SET is_presiding_officer = true WHERE id = '1a000000-0000-0000-0000-000000000001';
  INSERT INTO auth.users (id, email) VALUES
    ('aa000000-0000-0000-0000-000000000011','p11@test.com'),('aa000000-0000-0000-0000-000000000012','p12@test.com');
  INSERT INTO persons (id, full_name, school_email, auth_user_id) VALUES
    ('bb000000-0000-0000-0000-000000000011','Board One','p11@test.com','aa000000-0000-0000-0000-000000000011'),
    ('bb000000-0000-0000-0000-000000000012','Board Two','p12@test.com','aa000000-0000-0000-0000-000000000012');
  INSERT INTO group_memberships (person_id, group_id, role_type_id, status_id) VALUES
    ('bb000000-0000-0000-0000-000000000011','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001'),
    ('bb000000-0000-0000-0000-000000000012','6a000000-0000-0000-0000-000000000001','7a000000-0000-0000-0000-000000000012','5a000000-0000-0000-0000-000000000001');
$$;
-- The board: persons 1, 2 and 11 vote; 12 sits on it without a vote.
CREATE OR REPLACE FUNCTION t.setup_board(p_approver text, p_rule text, p_tie text) RETURNS void LANGUAGE sql AS $$
  SELECT t.setup_proposals();
  INSERT INTO subgroup_members (subgroup_id, person_id, is_voting)
  SELECT t.board(), x.p, x.v FROM (VALUES
    ('bb000000-0000-0000-0000-000000000001'::uuid, true), ('bb000000-0000-0000-0000-000000000002', true),
    ('bb000000-0000-0000-0000-000000000011', true), ('bb000000-0000-0000-0000-000000000012', false)) x(p, v);
  UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}',
    coalesce(settings -> 'general', '{}'::jsonb) || jsonb_build_object(
      'requirement_change_approver', p_approver, 'board_vote_rule', p_rule, 'board_tie_rule', p_tie))
  WHERE id = '6a000000-0000-0000-0000-000000000001';
$$;
CREATE OR REPLACE FUNCTION t.cp(p_req uuid) RETURNS requirement_change_proposals LANGUAGE sql SECURITY DEFINER AS $$
  SELECT * FROM requirement_change_proposals WHERE requirement_id = p_req ORDER BY (status = 'pending') DESC, decided_at DESC NULLS LAST LIMIT 1
$$;
\set e1 '''8a000000-0000-0000-0000-0000000000e1'''
\set d1 '''8a000000-0000-0000-0000-0000000000d1'''

BEGIN;  -- counting a board vote
SELECT t.ok(board_vote_outcome('majority_all', 5, 3, 0, 0) = 'pass', 'majority of the board: 3 of 5 passes at once');
SELECT t.ok(board_vote_outcome('majority_all', 5, 2, 0, 0) = 'open', '2 of 5 is still open');
SELECT t.ok(board_vote_outcome('majority_all', 5, 2, 3, 0) = 'fail', '2 yes, 3 no fails');
SELECT t.ok(board_vote_outcome('majority_all', 5, 2, 1, 2) = 'fail', 'abstentions do not help reach half the board');
SELECT t.ok(board_vote_outcome('majority_all', 4, 2, 2, 0) = 'tie', '2 against 2 is a tie');
SELECT t.ok(board_vote_outcome('majority_all', 4, 1, 3, 0) = 'fail', 'it fails as soon as it cannot pass');
SELECT t.ok(board_vote_outcome('majority_voting', 5, 2, 1, 2) = 'pass', 'majority of those voting: 2 to 1 with 2 abstaining passes');
SELECT t.ok(board_vote_outcome('majority_voting', 5, 2, 1, 0) = 'open', 'but not while the others could still turn it');
SELECT t.ok(board_vote_outcome('majority_voting', 4, 1, 1, 2) = 'tie', '1 against 1 is a tie');
SELECT t.ok(board_vote_outcome('majority_voting', 3, 0, 0, 3) = 'fail', 'nobody for it is not a tie');
SELECT t.ok(board_vote_outcome('two_thirds', 6, 4, 2, 0) = 'pass', 'two thirds: 4 to 2 passes');
SELECT t.ok(board_vote_outcome('two_thirds', 6, 3, 3, 0) = 'fail', '3 to 3 fails');
SELECT t.ok(board_vote_outcome('two_thirds', 6, 3, 1, 0) = 'open', '3 to 1 with 2 to come is open');
SELECT t.ok(board_vote_outcome('unanimous', 3, 2, 0, 0) = 'open', 'unanimous waits for everyone');
SELECT t.ok(board_vote_outcome('unanimous', 3, 2, 0, 1) = 'pass', 'an abstention does not block it');
SELECT t.ok(board_vote_outcome('unanimous', 3, 1, 1, 0) = 'fail', 'one no ends it');
SELECT t.ok(board_vote_outcome('majority_all', 0, 0, 0, 0) = 'open', 'an empty board decides nothing');
ROLLBACK;

BEGIN;  -- proposing
SELECT t.setup_proposals();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"quota_target": 12}', 'Because I say so')$$) = -1, 'a member cannot propose a change');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"quota_target": 12}', 'National raised the minimum')$$) = 1, 'the chair can propose a change to what they run');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000d1', '{}', 'We forgot this one')$$) = -1, 'but not adding a requirement');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"quota_target": 12}', 'ok')$$) = -1, 'a proposal needs a reason');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"quota_target": 10}', 'Same as before')$$) = -1, 'and something that actually changes');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"title": "Other"}', 'Rename it please')$$) = -1, 'only dates, amounts, targets and confirmation go through a proposal');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', jsonb_build_object('due_at', now() + interval '2 days'), 'Sooner please')$$) = -1, 'a new date must leave the notice period');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000f1', '{"quota_target": 9}', 'More interviews')$$) = -1, 'a strict program takes no proposals');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000f2', '{}', 'One more interview round')$$) = -1, 'not for a new requirement either');
SELECT propose_requirement_change(:e1, '{"quota_target": 12, "requires_verification": false}', 'National raised the minimum');
SELECT t.ok((SELECT status = 'pending' AND kind = 'change' AND changes = '{"quota_target": 12}'::jsonb AND approver = 'presiding_officer' AND proposed_by = 'bb000000-0000-0000-0000-000000000001' FROM t.cp(:e1)), 'the proposal is recorded with only what differs, under the rules of the day');
SELECT t.ok((SELECT quota_target = 10 FROM requirements WHERE id = :e1), 'nothing changes until it is approved');
SELECT t.ok((SELECT (previous ->> 'quota_target')::int = 10 AND previous ? 'due_at' FROM t.cp(:e1)), 'and it keeps the rules it would replace');
SELECT t.ok(t.rows($$SELECT propose_requirement_change('8a000000-0000-0000-0000-0000000000e1', '{"quota_target": 15}', 'Even more hours')$$) = -1, 'one open proposal per requirement');
SELECT t.ok(t.rows($$UPDATE requirement_change_proposals SET status = 'approved'$$) <= 0, 'nobody edits a proposal directly');
SELECT t.ok(t.rows($$INSERT INTO requirement_change_proposals (group_id, requirement_id, kind, reason, approver, vote_rule, tie_rule, status, proposed_by) VALUES ('6a000000-0000-0000-0000-000000000001','8a000000-0000-0000-0000-0000000000d1','publish','Sneaking it in','presiding_officer','majority_all','fails','approved','bb000000-0000-0000-0000-000000000001')$$) <= 0, 'or writes one in');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_proposals$$) = 1, 'an admin sees it');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_proposals$$) = 1, 'so does the chair who runs the requirement');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_proposals$$) = 0, 'a member does not');
SELECT t.ok(t.rows($$SELECT withdraw_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id)$$) = -1, 'and cannot withdraw it');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'or approve it');
ROLLBACK;

BEGIN;  -- the presiding officer decides
SELECT t.setup_proposals();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT propose_requirement_change(:e1, '{"quota_target": 12}', 'National raised the minimum');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'the chair who proposed it cannot approve it');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT vote_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, 'yes')$$) = -1, 'there is no board vote when the presiding officer approves');
SELECT t.ok((SELECT decide_requirement_change((t.cp(:e1)).id, true, 'Agreed at chapter')) = 'approved', 'the presiding officer approves');
SELECT t.ok((SELECT quota_target = 12 FROM requirements WHERE id = :e1), 'and the requirement changes');
SELECT t.ok((SELECT status = 'approved' AND decided_by = 'bb000000-0000-0000-0000-000000000001' AND decided_at IS NOT NULL AND decision_note = 'Agreed at chapter' FROM t.cp(:e1)), 'who decided, when and their note are recorded');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, false)$$) = -1, 'a decision is final');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 14 WHERE id = '8a000000-0000-0000-0000-0000000000e1'$$) <= 0, 'the lock is back afterwards');
SELECT propose_requirement_change(:e1, '{"quota_target": 20}', 'Twenty would be better');
SELECT t.ok((SELECT decide_requirement_change((t.cp(:e1)).id, false)) = 'declined', 'a proposal can be turned down');
SELECT t.ok((SELECT quota_target = 12 FROM requirements WHERE id = :e1), 'which leaves the requirement as it was');
SELECT propose_requirement_change(:e1, '{"quota_target": 14}', 'Fourteen then');
SELECT t.ok((SELECT withdraw_requirement_change((t.cp(:e1)).id)) = 'withdrawn', 'whoever proposed it can withdraw it');
-- adding a requirement late
SELECT propose_requirement_change(:d1, '{}', 'National added a service rule');
SELECT t.ok((SELECT kind = 'publish' FROM t.cp(:d1)), 'a draft in a published term is proposed as an addition');
SELECT t.ok((SELECT decide_requirement_change((t.cp(:d1)).id, true)) = 'approved', 'approving it');
SELECT t.ok((SELECT stage = 'published' AND late_reason = 'National added a service rule' AND published_at IS NOT NULL FROM requirements WHERE id = :d1), 'publishes it with the reason');
RESET ROLE;
SELECT t.ok((SELECT count(*) FROM requirement_assignments WHERE requirement_id = :d1) >= 2, 'and hands it to the people it is for');
ROLLBACK;

BEGIN;  -- notice is checked again when it is approved
SELECT t.setup_proposals();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:e1, jsonb_build_object('due_at', now() + interval '10 days'), 'The event moved up');
RESET ROLE;
UPDATE groups SET settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{general}', coalesce(settings -> 'general', '{}'::jsonb) || '{"requirement_change_notice_days": 30}') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'too little notice left: it cannot be approved');
SELECT t.ok((SELECT status = 'pending' FROM t.cp(:e1)), 'and stays open, to be withdrawn or turned down');
ROLLBACK;

BEGIN;  -- a vote of the executive board
SELECT t.setup_board('exec_board', 'majority_all', 'fails');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:e1, '{"quota_target": 12}', 'National raised the minimum');
SELECT t.ok((SELECT approver = 'exec_board' AND vote_rule = 'majority_all' AND tie_rule = 'fails' FROM t.cp(:e1)), 'the group setting sends it to the board');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'the presiding officer cannot decide it alone');
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_proposals$$) = 0, 'a board member without a vote does not see it');
SELECT t.ok(t.rows($$SELECT vote_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, 'yes')$$) = -1, 'and cannot vote');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$SELECT vote_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, 'yes')$$) = -1, 'nor can someone who is not on the board');
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_proposals$$) = 1, 'a voting member sees it');
SELECT t.ok(t.rows($$SELECT vote_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, 'maybe')$$) = -1, 'a vote is yes, no or abstain');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'no')) = 'pending', 'one vote of three decides nothing');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'yes')) = 'pending', 'a vote can be changed while it is open');
SELECT t.ok(t.rows($$SELECT 1 FROM requirement_change_votes$$) = 1, 'and still counts once');
SELECT t.ok((SELECT quota_target = 10 FROM requirements WHERE id = :e1), 'nothing has changed yet');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'yes')) = 'approved', 'the second yes of three passes it');
SELECT t.ok((SELECT quota_target = 12 FROM requirements WHERE id = :e1), 'and the requirement changes');
SELECT t.ok(t.rows($$SELECT vote_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, 'no')$$) = -1, 'voting is over once it is decided');
ROLLBACK;

BEGIN;  -- voted down; rules are those of the day it was proposed
SELECT t.setup_board('exec_board', 'majority_all', 'fails');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:e1, '{"quota_target": 12}', 'National raised the minimum');
RESET ROLE;
UPDATE groups SET settings = jsonb_set(settings, '{general,requirement_change_approver}', '"presiding_officer"') WHERE id = '6a000000-0000-0000-0000-000000000001';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'changing the setting afterwards does not change who decides an open proposal');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'no')) = 'pending', 'first no');
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'no')) = 'declined', 'the second no of three ends it');
SELECT t.ok((SELECT quota_target = 10 FROM requirements WHERE id = :e1), 'and nothing changes');
ROLLBACK;

BEGIN;  -- a tie fails
SELECT t.setup_board('exec_board', 'majority_voting', 'fails');
UPDATE subgroup_members SET is_voting = true WHERE person_id = 'bb000000-0000-0000-0000-000000000012';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:e1, '{"quota_target": 12}', 'National raised the minimum');
SELECT vote_requirement_change((t.cp(:e1)).id, 'yes');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT vote_requirement_change((t.cp(:e1)).id, 'yes');
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT vote_requirement_change((t.cp(:e1)).id, 'no');
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'no')) = 'declined', '2 against 2 fails where a tie fails');
ROLLBACK;

BEGIN;  -- a tie goes to the presiding officer
SELECT t.setup_board('exec_board', 'majority_voting', 'presiding_decides');
UPDATE subgroup_members SET is_voting = true WHERE person_id = 'bb000000-0000-0000-0000-000000000012';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:e1, '{"quota_target": 12}', 'National raised the minimum');
SELECT vote_requirement_change((t.cp(:e1)).id, 'yes');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT vote_requirement_change((t.cp(:e1)).id, 'yes');
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT vote_requirement_change((t.cp(:e1)).id, 'no');
SELECT t.ok(t.rows($$SELECT decide_requirement_change((t.cp('8a000000-0000-0000-0000-0000000000e1')).id, true)$$) = -1, 'only the presiding officer breaks a tie');
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT t.ok((SELECT vote_requirement_change((t.cp(:e1)).id, 'no')) = 'tied', '2 against 2 is a tie');
SELECT t.ok((SELECT tied AND status = 'pending' FROM t.cp(:e1)), 'it waits for the presiding officer');
RESET ROLE;
SELECT t.ok((SELECT array_agg(x) = ARRAY['bb000000-0000-0000-0000-000000000001'::uuid] FROM requirement_change_decider_person_ids((t.cp(:e1)).id) x), 'who is the one asked to decide now');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT decide_requirement_change((t.cp(:e1)).id, true)) = 'approved', 'the presiding officer breaks the tie');
SELECT t.ok((SELECT quota_target = 12 FROM requirements WHERE id = :e1), 'and the requirement changes');
ROLLBACK;

BEGIN;  -- what the screen reads
SELECT t.setup_board('exec_board', 'majority_all', 'fails');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT propose_requirement_change(:d1, '{}', 'National added a service rule');
SELECT t.login('aa000000-0000-0000-0000-000000000011');
SELECT t.ok(t.rows($$SELECT 1 FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d1'$$) = 0, 'a member on the board still does not see the draft itself');
SELECT t.ok((SELECT get_requirement_change_proposals('6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001') -> 0 -> 'requirement' ->> 'title') = 'Service hours', 'but is shown what is proposed, to vote on it');
SELECT t.ok((SELECT get_requirement_change_context('6a000000-0000-0000-0000-000000000001')) @> '{"is_presiding": false, "is_board_voter": true, "has_presiding_officer": true}', 'and is told they have a vote');
SELECT t.ok((SELECT jsonb_array_length(get_requirement_change_context('6a000000-0000-0000-0000-000000000001') -> 'voter_ids')) = 3, 'with three voting members on the board');
SELECT t.login('aa000000-0000-0000-0000-000000000012');
SELECT t.ok((SELECT get_requirement_change_proposals('6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001')) = '[]'::jsonb, 'someone without a vote is shown nothing');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT get_requirement_change_proposals('6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001')) = '[]'::jsonb, 'nor is an admin of another group');
SELECT t.ok((SELECT jsonb_array_length(get_requirement_change_context('6a000000-0000-0000-0000-000000000001') -> 'voter_ids')) = 0, 'who also cannot list this board');
ROLLBACK;
