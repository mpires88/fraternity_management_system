-- Phase 20.6a: permanent subgroups and the executive board. Chapter 6a…01:
-- admin = person 1 (holds Commander 1a…01), member = person 2, person 3 is an
-- alumni brother. From this setup: Social Chair 1a…05 held by person 2, the
-- Social Committee c1…01 led by that office, and the chapter's executive board.
CREATE OR REPLACE FUNCTION t.board() RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM subgroups WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND subgroup_type = 'exec_board'
$$;
CREATE OR REPLACE FUNCTION t.setup_subgroups() RETURNS void LANGUAGE sql AS $$
  INSERT INTO positions (id, group_id, title, slug) VALUES
    ('1a000000-0000-0000-0000-000000000005','6a000000-0000-0000-0000-000000000001','Social Chair','social-chair');
  INSERT INTO position_assignments (position_id, person_id, group_id, term_id) VALUES
    ('1a000000-0000-0000-0000-000000000005','bb000000-0000-0000-0000-000000000002','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001');
  INSERT INTO subgroups (id, group_id, name, slug, subgroup_type, head_position_id) VALUES
    ('c1000000-0000-0000-0000-000000000001','6a000000-0000-0000-0000-000000000001','Social Committee','social_committee','committee','1a000000-0000-0000-0000-000000000005');
$$;

BEGIN;  -- every group has one executive board
SELECT t.ok((SELECT count(*) FROM groups g WHERE NOT EXISTS (SELECT 1 FROM subgroups s WHERE s.group_id = g.id AND s.subgroup_type = 'exec_board' AND s.is_locked)) = 0, 'every group has a permanent executive board');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000001','Second Board','second_board','exec_board')$$) <= 0, 'a group cannot have a second one');
SELECT t.ok(t.rows($$UPDATE subgroups SET archived_at = now() WHERE subgroup_type = 'exec_board'$$) <= 0, 'it cannot be archived, by anyone');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE subgroups SET name = 'High Council' WHERE id = t.board()$$) = 1, 'an admin can rename it');
SELECT t.ok(t.rows($$UPDATE subgroups SET subgroup_type = 'committee' WHERE id = t.board()$$) <= 0, 'but not turn it into something else');
SELECT t.ok(t.rows($$UPDATE subgroups SET is_locked = false WHERE id = t.board()$$) <= 0, 'or unlock it');
SELECT t.ok(t.rows($$DELETE FROM subgroups WHERE id = t.board()$$) <= 0, 'or delete it');
ROLLBACK;

BEGIN;  -- archive, never delete; one name per group
SELECT t.setup_subgroups();
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000001','Brunch Club','brunch_club','ad_hoc')$$) <= 0, 'a member cannot create a subgroup');
SELECT t.ok(t.rows($$UPDATE subgroups SET name = 'Mine' WHERE id = 'c1000000-0000-0000-0000-000000000001'$$) <= 0, 'or rename one, even the one their office leads');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000001','Brunch Club','brunch_club','ad_hoc')$$) = 1, 'an admin can');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000001','  social COMMITTEE ','social_committee_2','committee')$$) = -1, 'a name already used in the group is refused, whatever the capitals or spaces');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000002','Social Committee','social_committee','committee')$$) <= 0, 'an admin cannot create one in a group they do not run');
SELECT t.ok(t.rows($$DELETE FROM subgroups WHERE id = 'c1000000-0000-0000-0000-000000000001'$$) <= 0, 'an admin cannot delete a subgroup');
SELECT t.ok(t.rows($$UPDATE subgroups SET archived_at = '2000-01-01', archived_by = 'bb000000-0000-0000-0000-000000000002' WHERE id = 'c1000000-0000-0000-0000-000000000001'$$) = 1, 'an admin can archive it');
UPDATE subgroups SET archived_at = '2000-01-01', archived_by = 'bb000000-0000-0000-0000-000000000002' WHERE id = 'c1000000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT t.ok((SELECT archived_by = 'bb000000-0000-0000-0000-000000000001' AND archived_at > now() - interval '1 minute' FROM subgroups WHERE id = 'c1000000-0000-0000-0000-000000000001'), 'who and when are recorded, not supplied');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO subgroups (group_id, name, slug, subgroup_type) VALUES ('6a000000-0000-0000-0000-000000000001','Social Committee','social_committee_3','committee')$$) = -1, 'its name stays taken while it is archived');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000002')$$) <= 0, 'nobody is added to an archived subgroup');
SELECT t.ok(t.rows($$UPDATE subgroups SET archived_at = NULL WHERE id = 'c1000000-0000-0000-0000-000000000001'$$) = 1, 'and it can be brought back');
SELECT t.ok(t.rows($$UPDATE subgroups SET group_id = '6a000000-0000-0000-0000-000000000002' WHERE id = 'c1000000-0000-0000-0000-000000000001'$$) <= 0, 'a subgroup cannot move to another group');
ROLLBACK;

BEGIN;  -- who manages the member list
SELECT t.setup_subgroups();
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000003')$$) <= 0, 'a member cannot add themselves to a committee');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000003')$$) = 1, 'the office that leads a committee adds its members');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000009')$$) <= 0, 'but only people who are in the group');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES (t.board(),'bb000000-0000-0000-0000-000000000002')$$) <= 0, 'an officer cannot put anyone on the executive board');
SELECT t.ok(t.rows($$INSERT INTO subgroup_positions (subgroup_id, position_id) VALUES (t.board(),'1a000000-0000-0000-0000-000000000005')$$) <= 0, 'or seat their own office on it');
INSERT INTO subgroup_members (id, subgroup_id, person_id) VALUES ('c2000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000003');
SELECT t.ok(t.rows($$UPDATE subgroup_members SET person_id = 'bb000000-0000-0000-0000-000000000001' WHERE id = 'c2000000-0000-0000-0000-000000000001'$$) <= 0, 'a membership row cannot be re-pointed at someone else');
SELECT t.ok(t.rows($$UPDATE subgroup_members SET left_at = CURRENT_DATE WHERE id = 'c2000000-0000-0000-0000-000000000001'$$) = 1, 'the office can take a member off again');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id) VALUES ('c1000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001')$$) <= 0, 'an admin of another group cannot touch it');
ROLLBACK;

BEGIN;  -- the executive board: by position, plus hand-added voting or not
SELECT t.setup_subgroups();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$INSERT INTO subgroup_positions (subgroup_id, position_id) VALUES (t.board(),'1a000000-0000-0000-0000-000000000001'), (t.board(),'1a000000-0000-0000-0000-000000000005')$$) = 2, 'an admin seats positions on the board');
INSERT INTO subgroup_positions (subgroup_id, position_id) VALUES (t.board(),'1a000000-0000-0000-0000-000000000001'), (t.board(),'1a000000-0000-0000-0000-000000000005');
SELECT t.ok(t.rows($$INSERT INTO subgroup_members (subgroup_id, person_id, is_voting) VALUES (t.board(),'bb000000-0000-0000-0000-000000000003', false)$$) = 1, 'and adds someone by hand as a non-voting member');
INSERT INTO subgroup_members (subgroup_id, person_id, is_voting) VALUES (t.board(),'bb000000-0000-0000-0000-000000000003', false), (t.board(),'bb000000-0000-0000-0000-000000000002', false);
SELECT t.ok((SELECT count(*) FROM subgroup_current_members(t.board())) = 3, 'the board is the two office holders and the hand-added person, each once');
SELECT t.ok((SELECT count(*) FROM subgroup_current_members(t.board()) WHERE is_voting) = 2, 'the office holders vote');
SELECT t.ok((SELECT is_voting AND via_position FROM subgroup_current_members(t.board()) WHERE person_id = 'bb000000-0000-0000-0000-000000000002'), 'someone there by position votes even if also added by hand as non-voting');
SELECT t.ok((SELECT NOT is_voting AND NOT via_position FROM subgroup_current_members(t.board()) WHERE person_id = 'bb000000-0000-0000-0000-000000000003'), 'the hand-added person does not');
SELECT t.ok(t.rows($$INSERT INTO subgroup_positions (subgroup_id, position_id) SELECT t.board(), p.id FROM positions p WHERE p.group_id <> '6a000000-0000-0000-0000-000000000001' LIMIT 1$$) <= 0, 'a position of another group cannot sit on it');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.board() IN (SELECT get_my_subgroup_ids()), 'an office holder counts as a member of the board');
SELECT t.ok((SELECT count(*) FROM subgroup_current_members(t.board())) = 3, 'members of the group can see who is on it');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok((SELECT count(*) FROM subgroup_current_members(t.board())) = 0, 'someone outside the group cannot');
RESET ROLE;
UPDATE position_assignments SET term_end = '2000-01-01' WHERE position_id = '1a000000-0000-0000-0000-000000000005';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok((SELECT NOT is_voting AND NOT via_position FROM subgroup_current_members(t.board()) WHERE person_id = 'bb000000-0000-0000-0000-000000000002'), 'when the office ends, so does the seat: only the hand-added, non-voting one is left');
SELECT t.ok(t.rows($$DELETE FROM subgroup_positions WHERE subgroup_id = t.board() AND position_id = '1a000000-0000-0000-0000-000000000005'$$) = 1, 'an admin can take a position off the board');
ROLLBACK;
