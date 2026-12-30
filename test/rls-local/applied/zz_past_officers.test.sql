-- Phase 26.6b: officers of earlier semesters.
-- Fixture: chapter 6a…01, term definition 2a…01 (Spring, Feb 1 to May 31),
-- office Commander 1a…01, bb…01 admin, bb…02 member, bb…09 outsider.
\set g '''6a000000-0000-0000-0000-000000000001'''
\set def '''2a000000-0000-0000-0000-000000000001'''
\set office '''1a000000-0000-0000-0000-000000000001'''
BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format('SELECT add_past_term(%L, %L, 2019)', :g, :def)) = -1, 'a member cannot add a past term');

SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT add_past_term(:g, :def, 2019) AS term \gset
SELECT t.ok((SELECT name || '/' || status || '/' || ends_on FROM terms WHERE id = :'term') = 'Spring 2019/completed/2019-05-31', 'an admin adds Spring 2019, already completed');
SELECT t.ok(add_past_term(:g, :def, 2019) = :'term', 'asking again finds the same term');
SELECT t.ok(t.rows(format('SELECT add_past_term(%L, %L, 2027)', :g, :def)) = -1, 'a term that is not over is refused');
SELECT add_past_officer(:g, :'term', :office, 'bb000000-0000-0000-0000-000000000002') AS pa \gset
SELECT t.ok((SELECT term_end FROM position_assignments WHERE id = :'pa') = '2019-06-01', 'the entry ends the day after the term did');
SELECT t.ok(t.rows(format('SELECT add_past_officer(%L, %L, %L, %L)', :g, :'term', :office, 'bb000000-0000-0000-0000-000000000002')) = -1, 'the same person is not listed twice');
SELECT t.ok(t.rows(format('SELECT add_past_officer(%L, %L, %L, %L)', :g, :'term', :office, 'bb000000-0000-0000-0000-000000000009')) = -1, 'someone not on the roster is refused');
SELECT t.ok(t.rows(format('SELECT add_past_officer(%L, %L, %L, %L)', :g, '3a000000-0000-0000-0000-000000000001', :office, 'bb000000-0000-0000-0000-000000000002')) = -1, 'the current term is refused: that is done in Settings');
SELECT t.ok(t.rows(format('SELECT remove_past_officer(%L)', (SELECT id FROM position_assignments WHERE term_id = '3a000000-0000-0000-0000-000000000001' AND person_id = 'bb000000-0000-0000-0000-000000000001' LIMIT 1))) = -1, 'a sitting officer cannot be removed this way');

-- The past entry gives the member no powers today.
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM get_my_position_ids() p WHERE p = :office), 'a past entry gives no office today');
SELECT t.ok(t.rows('SELECT 1 FROM position_assignments WHERE term_end = ''2019-06-01''') = 1, 'every member can read it');
SELECT t.ok(t.rows(format('SELECT remove_past_officer(%L)', :'pa')) = -1, 'a member cannot remove it');

RESET ROLE;
SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(add_past_officer(:g, :'term', :office, 'bb000000-0000-0000-0000-000000000001') IS NOT NULL, 'a platform admin can add one too');
SELECT t.ok(remove_past_officer(:'pa'), 'and remove one');
RESET ROLE;
SELECT t.ok((SELECT count(*) FROM position_assignments WHERE term_id = :'term') = 1, 'one entry is left for that term');
ROLLBACK;
