-- Phase 20.8b: attendance-rate requirements. Built on t.setup_events():
-- admin = person 1 (presiding), member = person 2, person 3 = service chair.
-- Requirement 8a…d1: 75% of chapter meetings, assigned to persons 2 and 3.
-- Past chapter meetings m1, m2, m3, m4; e1 is going on now (not over yet),
-- e3 is tomorrow.
\set r1 '''8a000000-0000-0000-0000-0000000000d1'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''
CREATE OR REPLACE FUNCTION t.rate(p_person uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT progress::int || '/' || status FROM requirement_assignments
  WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = p_person
$$;
CREATE OR REPLACE FUNCTION t.mtg(n int) RETURNS uuid LANGUAGE sql AS $$
  SELECT ('ee000000-0000-0000-0000-0000000000a' || n)::uuid
$$;
CREATE OR REPLACE FUNCTION t.setup_rate() RETURNS void LANGUAGE sql AS $$
  SELECT t.setup_events();
  UPDATE group_memberships SET started_at = current_date - 60 WHERE group_id = '6a000000-0000-0000-0000-000000000001';
  INSERT INTO events (id, group_id, term_id, title, starts_at, ends_at, kind, category_id, created_by)
  SELECT t.mtg(n), '6a000000-0000-0000-0000-000000000001', '3a000000-0000-0000-0000-000000000001', 'Meeting ' || n,
         now() - (n || ' days')::interval, now() - (n || ' days')::interval + interval '1 hour', 'meeting', t.cat('chapter_meeting'), 'bb000000-0000-0000-0000-000000000001'
  FROM generate_series(1, 4) n;
  INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, quota_target, assign_to, rate_category_id, stage, published_at) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Chapter meetings','attendance_rate',75,'custom', t.cat('chapter_meeting'),'published', now() - interval '9 days');
  INSERT INTO requirement_assignments (requirement_id, person_id) VALUES
    ('8a000000-0000-0000-0000-0000000000d1','bb000000-0000-0000-0000-000000000002'),
    ('8a000000-0000-0000-0000-0000000000d1','bb000000-0000-0000-0000-000000000003');
$$;

BEGIN;  -- the rules of the kind
SELECT t.setup_events();
SELECT t.ok(t.rows($$INSERT INTO requirements (group_id, term_id, created_by, title, kind, quota_target, assign_to) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','X','attendance_rate',120,'custom')$$) = -1, 'the share is at most 100');
SELECT t.ok(t.rows($$INSERT INTO requirements (group_id, term_id, created_by, title, kind, assign_to) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','X','attendance_rate','custom')$$) = -1, 'and it must be given');
SELECT t.ok(t.rows($$INSERT INTO requirements (group_id, term_id, created_by, title, kind, quota_target, assign_to, rate_category_id) VALUES ('6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','X','attendance_rate',50,'custom', t.cat2('social'))$$) = -1, 'the category must be the group''s own');
INSERT INTO requirements (id, group_id, term_id, created_by, title, kind, assign_to, rate_category_id) VALUES ('8a000000-0000-0000-0000-0000000000d9','6a000000-0000-0000-0000-000000000001','3a000000-0000-0000-0000-000000000001','bb000000-0000-0000-0000-000000000001','Task','task','custom', t.cat('social'));
SELECT t.ok((SELECT rate_category_id IS NULL FROM requirements WHERE id = '8a000000-0000-0000-0000-0000000000d9'), 'a category on another kind of requirement is dropped');
ROLLBACK;

BEGIN;  -- counting
SELECT t.setup_rate();
SELECT t.ok(t.rate(:p2) = '0/pending', 'a member starts at their rate so far: four meetings, none attended');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_event_attendance(t.mtg(1), ARRAY[:p2, :p3]::uuid[], 'present');
SELECT set_event_attendance(t.mtg(2), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '50/pending', 'two of four is 50%');
SELECT t.ok(t.rate(:p3) = '25/pending', 'each member has their own count');
SELECT set_event_attendance(t.mtg(3), ARRAY[:p2]::uuid[], 'excused', 'Exam');
SELECT t.ok(t.rate(:p2) = '66/pending', 'an excused absence leaves the count: two of three');
SELECT set_event_attendance(t.mtg(4), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '100/pending', 'three of three is 100%, and it stays open while the term runs');
SELECT set_event_attendance('ee000000-0000-0000-0000-000000000001', ARRAY[:p3]::uuid[], 'present');
SELECT t.ok(t.rate(:p3) = '25/pending', 'a meeting still going on does not count yet');
SELECT set_event_attendance('ee000000-0000-0000-0000-000000000002', ARRAY[:p3]::uuid[], 'present');
SELECT t.ok(t.rate(:p3) = '25/pending', 'an event in another category does not count');
SELECT set_event_attendance(t.mtg(4), ARRAY[:p2]::uuid[], 'absent');
SELECT t.ok(t.rate(:p2) = '66/pending', 'clearing a mark lowers the rate again');
SELECT t.ok((get_attendance_rate_detail((SELECT id FROM requirement_assignments WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000002')) ->> 'counted')::int = 3, 'an admin reads a member''s count');
SELECT t.ok(jsonb_array_length(get_attendance_rate_summary(:r1)) = 2, 'and the summary for everyone');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(jsonb_array_length(get_attendance_rate_detail((SELECT id FROM requirement_assignments WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000002')) -> 'events') = 4, 'a member reads their own count and the events behind it');
SELECT t.ok(get_attendance_rate_detail((SELECT id FROM requirement_assignments WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000003')) IS NULL, 'but not another member''s');
SELECT t.ok(get_attendance_rate_summary(:r1) = '[]'::jsonb, 'or the summary');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET progress = 100 WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000002' RETURNING 1$$) <= 0, 'a member cannot set their own rate');
SELECT t.ok(t.rows($$UPDATE requirement_assignments SET status = 'complete' WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000002' RETURNING 1$$) <= 0, 'or mark it done themselves');
ROLLBACK;

BEGIN;  -- events changing
SELECT t.setup_rate();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_event_attendance(t.mtg(1), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '25/pending', 'one of four');
DELETE FROM events WHERE id = t.mtg(4);
SELECT t.ok(t.rate(:p2) = '33/pending', 'removing an event recounts: one of three');
UPDATE events SET takes_attendance = false WHERE id = t.mtg(3);
SELECT t.ok(t.rate(:p2) = '50/pending', 'an event that stops taking attendance leaves the count');
UPDATE events SET category_id = t.cat('social') WHERE id = t.mtg(2);
SELECT t.ok(t.rate(:p2) = '100/pending', 'so does one moved to another category');
ROLLBACK;

BEGIN;  -- measured from the day they joined
SELECT t.setup_rate();
UPDATE group_memberships SET started_at = current_date - 2 WHERE group_id = '6a000000-0000-0000-0000-000000000001' AND person_id = :p3;
SELECT recount_attendance_rate(:r1);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_event_attendance(t.mtg(1), ARRAY[:p3]::uuid[], 'present');
SELECT t.ok((get_attendance_rate_detail((SELECT id FROM requirement_assignments WHERE requirement_id = '8a000000-0000-0000-0000-0000000000d1' AND person_id = 'bb000000-0000-0000-0000-000000000003')) ->> 'counted')::int <= 2, 'meetings before a member joined are not counted against them');
ROLLBACK;

BEGIN;  -- all events, and closing
SELECT t.setup_rate();
UPDATE requirements SET rate_category_id = NULL WHERE id = :r1;
SELECT recount_attendance_rate(:r1);
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_event_attendance(t.mtg(1), ARRAY[:p2]::uuid[], 'present');
SELECT set_event_attendance(t.mtg(2), ARRAY[:p2]::uuid[], 'present');
SELECT set_event_attendance(t.mtg(3), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '75/pending', 'with no category every event that takes attendance counts: three of four past ones');
ROLLBACK;

BEGIN;  -- once the requirement has closed, a met rate completes it
SELECT t.setup_rate();
UPDATE requirements SET due_at = now() - interval '1 minute' WHERE id = :r1;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT set_event_attendance(t.mtg(1), ARRAY[:p2, :p3]::uuid[], 'present');
SELECT set_event_attendance(t.mtg(2), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '50/pending', 'below the mark it stays open');
SELECT set_event_attendance(t.mtg(3), ARRAY[:p2]::uuid[], 'present');
SELECT t.ok(t.rate(:p2) = '75/complete', 'at the mark, after closing, it is complete');
SELECT t.ok(t.rate(:p3) = '25/pending', 'the member below the mark is not');
SELECT set_event_attendance(t.mtg(3), ARRAY[:p2]::uuid[], 'absent');
SELECT t.ok(t.rate(:p2) = '50/complete', 'a completed one is not reopened by a later correction');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT refresh_attendance_rates('6a000000-0000-0000-0000-000000000001');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT refresh_attendance_rates('6a000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rate(:p3) = '25/pending', 'a refresh changes nothing that is already right');
ROLLBACK;

BEGIN;  -- which events count freezes at publishing
SELECT t.setup_rate();
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows($$UPDATE requirements SET rate_category_id = NULL WHERE id = '8a000000-0000-0000-0000-0000000000d1' RETURNING 1$$) = -1, 'after the fix window an admin cannot change which events count');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 90 WHERE id = '8a000000-0000-0000-0000-0000000000d1' RETURNING 1$$) = -1, 'or raise the share without approval');
SELECT t.ok(t.rows($$UPDATE requirements SET quota_target = 60 WHERE id = '8a000000-0000-0000-0000-0000000000d1' RETURNING 1$$) = 1, 'lowering it is allowed');
ROLLBACK;
