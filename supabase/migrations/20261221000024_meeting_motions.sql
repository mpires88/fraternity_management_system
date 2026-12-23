-- Phase 21.4: motions and votes.
-- A motion is an agenda item of kind 'motion' with a structured record:
-- wording, mover, seconder (picked from the members present), how the vote
-- was taken, the counts and the result. The vote is taken by voice, counted
-- by hand, or opened in the app for the members in the room. App votes are
-- Polls rows (no second voting engine); a trigger keeps them to members
-- marked present who have not left.

CREATE TABLE IF NOT EXISTS meeting_motions (
  item_id uuid PRIMARY KEY REFERENCES meeting_items(id) ON DELETE CASCADE,
  wording text CHECK (wording IS NULL OR char_length(wording) <= 2000),
  moved_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  seconded_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  -- voice: by voice or without objection, no count. counted: by hand.
  -- app: members vote in the app.
  how text NOT NULL DEFAULT 'voice' CHECK (how IN ('voice', 'counted', 'app')),
  passing text NOT NULL DEFAULT 'majority' CHECK (passing IN ('majority', 'two_thirds')),
  votes_for integer CHECK (votes_for IS NULL OR votes_for BETWEEN 0 AND 100000),
  votes_against integer CHECK (votes_against IS NULL OR votes_against BETWEEN 0 AND 100000),
  votes_abstain integer CHECK (votes_abstain IS NULL OR votes_abstain BETWEEN 0 AND 100000),
  result text CHECK (result IS NULL OR result IN ('adopted', 'failed', 'tabled', 'withdrawn')),
  poll_id uuid REFERENCES polls(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  CHECK (moved_by IS NULL OR seconded_by IS NULL OR moved_by <> seconded_by)
);
CREATE INDEX IF NOT EXISTS meeting_motions_poll_idx ON meeting_motions (poll_id);

ALTER TABLE meeting_motions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meeting_motions FROM anon, authenticated;
GRANT ALL ON meeting_motions TO service_role;

-- Does the vote pass. Abstentions do not count either way (Robert's Rules):
-- a majority is more for than against, two thirds is at least twice as many.
CREATE OR REPLACE FUNCTION motion_passes(p_for integer, p_against integer, p_passing text)
RETURNS boolean
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE WHEN p_passing = 'two_thirds'
              THEN p_for > 0 AND p_for >= 2 * p_against
              ELSE p_for > p_against END
$$;

-- Is this member in the room: marked present and not marked as having left.
CREATE OR REPLACE FUNCTION is_in_the_room(p_event_id uuid, p_person_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM event_attendance a
    WHERE a.event_id = p_event_id AND a.person_id = p_person_id
      AND a.status = 'present' AND a.left_at IS NULL
  )
$$;

REVOKE ALL ON FUNCTION is_in_the_room(uuid, uuid) FROM PUBLIC;

-- The motion item with its meeting, after checking the caller writes the
-- minutes, they are a draft, and the meeting has started.
CREATE OR REPLACE FUNCTION motion_for_writing(p_item_id uuid, OUT event_id uuid, OUT is_closed boolean, OUT title text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
BEGIN
  SELECT s.event_id, s.is_closed, i.title, i.kind INTO event_id, is_closed, title, v_kind
  FROM meeting_items i JOIN meeting_sections s ON s.id = i.section_id
  WHERE i.id = p_item_id;
  IF event_id IS NULL THEN
    RAISE EXCEPTION 'That item is not on an agenda' USING ERRCODE = '42501';
  END IF;
  PERFORM assert_minutes_writer(event_id);
  IF v_kind <> 'motion' THEN
    RAISE EXCEPTION 'That agenda item is not a motion' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM meeting_minutes m
    WHERE m.event_id = motion_for_writing.event_id AND m.called_to_order_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'This meeting has not started' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE ALL ON FUNCTION motion_for_writing(uuid) FROM PUBLIC;

-- Records a motion: wording, mover, seconder, and a vote taken by voice or
-- counted by hand. p_motion: {wording, moved_by, seconded_by, how, passing,
-- votes_for, votes_against, votes_abstain, result}.
CREATE OR REPLACE FUNCTION save_motion(p_item_id uuid, p_motion jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  cur meeting_motions;
  v_poll_status text;
  v_wording text := nullif(btrim(coalesce(p_motion ->> 'wording', '')), '');
  v_moved uuid := nullif(p_motion ->> 'moved_by', '')::uuid;
  v_seconded uuid := nullif(p_motion ->> 'seconded_by', '')::uuid;
  v_how text := coalesce(p_motion ->> 'how', 'voice');
  v_passing text := coalesce(p_motion ->> 'passing', 'majority');
  v_for integer;
  v_against integer;
  v_abstain integer;
  v_result text := nullif(p_motion ->> 'result', '');
BEGIN
  SELECT * INTO v FROM motion_for_writing(p_item_id);
  SELECT * INTO cur FROM meeting_motions WHERE item_id = p_item_id;
  IF cur.poll_id IS NOT NULL THEN
    SELECT p.status INTO v_poll_status FROM polls p WHERE p.id = cur.poll_id;
  END IF;
  IF v_poll_status = 'open' THEN
    RAISE EXCEPTION 'Voting is open on this motion. Close the vote first' USING ERRCODE = '22023';
  END IF;

  IF char_length(coalesce(v_wording, '')) > 2000 THEN
    RAISE EXCEPTION 'Keep the wording to 2000 characters' USING ERRCODE = '22023';
  END IF;
  IF v_passing NOT IN ('majority', 'two_thirds') THEN
    RAISE EXCEPTION 'A motion passes by a majority or by two thirds' USING ERRCODE = '22023';
  END IF;
  IF v_result IS NOT NULL AND v_result NOT IN ('adopted', 'failed', 'tabled', 'withdrawn') THEN
    RAISE EXCEPTION 'That is not a result of a motion' USING ERRCODE = '22023';
  END IF;
  IF v_moved IS NOT NULL AND v_moved = v_seconded THEN
    RAISE EXCEPTION 'The mover cannot second their own motion' USING ERRCODE = '22023';
  END IF;
  -- Mover and seconder are members marked present at this meeting.
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY[v_moved, v_seconded]) x
    WHERE x IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM event_attendance a
      WHERE a.event_id = v.event_id AND a.person_id = x AND a.status = 'present'
    )
  ) THEN
    RAISE EXCEPTION 'The mover and the seconder are picked from the members marked present'
      USING ERRCODE = '22023';
  END IF;

  IF v_poll_status = 'closed' THEN
    -- Voted in the app: the counts are the poll's and stay as they are.
    v_how := 'app';
    v_passing := cur.passing;
    v_for := cur.votes_for; v_against := cur.votes_against; v_abstain := cur.votes_abstain;
  ELSIF v_how = 'counted' THEN
    v_for := (p_motion ->> 'votes_for')::integer;
    v_against := (p_motion ->> 'votes_against')::integer;
    v_abstain := coalesce((p_motion ->> 'votes_abstain')::integer, 0);
    IF v_for IS NULL OR v_against IS NULL OR v_for < 0 OR v_against < 0 OR v_abstain < 0 THEN
      RAISE EXCEPTION 'Enter how many voted for and against' USING ERRCODE = '22023';
    END IF;
    IF v_result IS NULL OR v_result IN ('adopted', 'failed') THEN
      v_result := CASE WHEN motion_passes(v_for, v_against, v_passing) THEN 'adopted' ELSE 'failed' END;
    END IF;
  ELSIF v_how = 'voice' THEN
    v_for := NULL; v_against := NULL; v_abstain := NULL;
  ELSE
    RAISE EXCEPTION 'Record a vote by voice or a count by hand, or open the vote in the app'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO meeting_motions (item_id, wording, moved_by, seconded_by, how, passing,
                               votes_for, votes_against, votes_abstain, result, updated_by)
  VALUES (p_item_id, v_wording, v_moved, v_seconded, v_how, v_passing,
          v_for, v_against, v_abstain, v_result, get_my_person_id())
  ON CONFLICT (item_id) DO UPDATE
    SET wording = EXCLUDED.wording, moved_by = EXCLUDED.moved_by, seconded_by = EXCLUDED.seconded_by,
        how = EXCLUDED.how, passing = EXCLUDED.passing, votes_for = EXCLUDED.votes_for,
        votes_against = EXCLUDED.votes_against, votes_abstain = EXCLUDED.votes_abstain,
        result = EXCLUDED.result, updated_at = now(), updated_by = EXCLUDED.updated_by;
END $$;

REVOKE ALL ON FUNCTION save_motion(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION save_motion(uuid, jsonb) TO authenticated;

-- Opens the vote in the app for the members in the room. Returns the poll.
CREATE OR REPLACE FUNCTION open_motion_vote(p_item_id uuid, p_secret boolean, p_passing text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  e events;
  cur meeting_motions;
  v_me uuid := get_my_person_id();
  v_poll uuid;
  v_title text;
BEGIN
  SELECT * INTO v FROM motion_for_writing(p_item_id);
  IF p_passing NOT IN ('majority', 'two_thirds') THEN
    RAISE EXCEPTION 'A motion passes by a majority or by two thirds' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM meeting_minutes m WHERE m.event_id = v.event_id AND m.adjourned_at IS NOT NULL) THEN
    RAISE EXCEPTION 'The meeting has ended' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO cur FROM meeting_motions WHERE item_id = p_item_id;
  IF cur.poll_id IS NOT NULL THEN
    RAISE EXCEPTION 'This motion has already been put to a vote in the app' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM event_attendance a
    WHERE a.event_id = v.event_id AND a.status = 'present' AND a.left_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Nobody is marked present. Take attendance first' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO e FROM events WHERE id = v.event_id;
  -- Polls are listed to the whole group: a closed section's motion keeps
  -- its wording out of the poll.
  v_title := CASE WHEN v.is_closed THEN 'Vote in closed session'
                  ELSE left(coalesce(cur.wording, v.title), 200) END;
  INSERT INTO polls (group_id, term_id, title, lifecycle, status, voting_method, method_settings,
                     vote_privacy, allow_proxies, allow_abstain, created_by)
  VALUES (e.group_id, e.term_id, v_title, 'published', 'open',
          CASE WHEN p_passing = 'two_thirds' THEN 'supermajority' ELSE 'plurality' END,
          CASE WHEN p_passing = 'two_thirds' THEN '{"threshold": 0.6667}'::jsonb ELSE '{}'::jsonb END,
          CASE WHEN coalesce(p_secret, false) THEN 'private' ELSE 'public' END,
          false, true, v_me)
  RETURNING id INTO v_poll;
  INSERT INTO poll_options (poll_id, label, sort_order) VALUES (v_poll, 'Yes', 0), (v_poll, 'No', 1);
  INSERT INTO poll_participants (poll_id, person_id)
  SELECT v_poll, a.person_id FROM event_attendance a
  WHERE a.event_id = v.event_id AND a.status = 'present' AND a.left_at IS NULL;

  INSERT INTO meeting_motions (item_id, how, passing, poll_id, updated_by)
  VALUES (p_item_id, 'app', p_passing, v_poll, v_me)
  ON CONFLICT (item_id) DO UPDATE
    SET how = 'app', passing = EXCLUDED.passing, poll_id = EXCLUDED.poll_id,
        votes_for = NULL, votes_against = NULL, votes_abstain = NULL, result = NULL,
        updated_at = now(), updated_by = EXCLUDED.updated_by;
  RETURN v_poll;
END $$;

REVOKE ALL ON FUNCTION open_motion_vote(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION open_motion_vote(uuid, boolean, text) TO authenticated;

-- A member in the room votes: 'yes', 'no' or 'abstain'. Once.
CREATE OR REPLACE FUNCTION cast_motion_vote(p_item_id uuid, p_choice text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_event uuid;
  v_poll uuid;
  v_option uuid;
BEGIN
  SELECT s.event_id, mm.poll_id INTO v_event, v_poll
  FROM meeting_motions mm
  JOIN meeting_items i ON i.id = mm.item_id
  JOIN meeting_sections s ON s.id = i.section_id
  JOIN polls p ON p.id = mm.poll_id
  WHERE mm.item_id = p_item_id AND p.status = 'open' AND p.lifecycle = 'published';
  IF v_poll IS NULL OR v_me IS NULL THEN
    RAISE EXCEPTION 'Voting is not open on this motion' USING ERRCODE = '22023';
  END IF;
  IF NOT is_in_the_room(v_event, v_me) THEN
    RAISE EXCEPTION 'Only members marked present at this meeting can vote' USING ERRCODE = '42501';
  END IF;
  IF p_choice NOT IN ('yes', 'no', 'abstain') THEN
    RAISE EXCEPTION 'Vote yes, no or abstain' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM votes x WHERE x.poll_id = v_poll AND x.person_id = v_me) THEN
    RAISE EXCEPTION 'You have already voted on this motion' USING ERRCODE = '22023';
  END IF;
  IF p_choice <> 'abstain' THEN
    SELECT o.id INTO v_option FROM poll_options o
    WHERE o.poll_id = v_poll AND o.sort_order = CASE WHEN p_choice = 'yes' THEN 0 ELSE 1 END;
  END IF;
  INSERT INTO poll_participants (poll_id, person_id) VALUES (v_poll, v_me)
  ON CONFLICT (poll_id, person_id) DO NOTHING;
  INSERT INTO votes (poll_id, person_id, vote_data)
  VALUES (v_poll, v_me, CASE WHEN p_choice = 'abstain' THEN jsonb_build_object('abstain', true)
                             ELSE jsonb_build_object('optionId', v_option) END);
END $$;

REVOKE ALL ON FUNCTION cast_motion_vote(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cast_motion_vote(uuid, text) TO authenticated;

-- The same rule for a vote cast from the Polls page: a meeting's vote is
-- for the members in the room, in person.
CREATE OR REPLACE FUNCTION votes_meeting_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event uuid;
BEGIN
  SELECT s.event_id INTO v_event
  FROM meeting_motions mm
  JOIN meeting_items i ON i.id = mm.item_id
  JOIN meeting_sections s ON s.id = i.section_id
  WHERE mm.poll_id = NEW.poll_id;
  IF v_event IS NULL THEN RETURN NEW; END IF;
  IF NEW.cast_by_person_id IS NOT NULL OR NOT is_in_the_room(v_event, NEW.person_id) THEN
    RAISE EXCEPTION 'Only members marked present at this meeting can vote' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS votes_meeting_guard ON votes;
CREATE TRIGGER votes_meeting_guard
  BEFORE INSERT ON votes
  FOR EACH ROW EXECUTE FUNCTION votes_meeting_guard();

-- Closes the vote, counts it and records the result on the motion.
CREATE OR REPLACE FUNCTION close_motion_vote(p_item_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  cur meeting_motions;
  v_yes uuid;
  v_for integer;
  v_against integer;
  v_abstain integer;
  v_rows int;
BEGIN
  SELECT * INTO v FROM motion_for_writing(p_item_id);
  SELECT * INTO cur FROM meeting_motions WHERE item_id = p_item_id;
  -- A closed section's vote also leaves the Polls list.
  UPDATE polls
  SET status = 'closed', updated_at = now(),
      lifecycle = CASE WHEN v.is_closed THEN 'archived' ELSE lifecycle END
  WHERE id = cur.poll_id AND status = 'open';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RAISE EXCEPTION 'Voting is not open on this motion' USING ERRCODE = '22023';
  END IF;
  SELECT o.id INTO v_yes FROM poll_options o WHERE o.poll_id = cur.poll_id AND o.sort_order = 0;
  SELECT count(*) FILTER (WHERE x.vote_data ->> 'optionId' = v_yes::text),
         count(*) FILTER (WHERE x.vote_data ->> 'optionId' IS NOT NULL
                            AND x.vote_data ->> 'optionId' <> v_yes::text),
         count(*) FILTER (WHERE x.vote_data ->> 'optionId' IS NULL)
  INTO v_for, v_against, v_abstain
  FROM votes x WHERE x.poll_id = cur.poll_id;
  -- Everyone in the room at the close could have voted.
  INSERT INTO poll_participants (poll_id, person_id)
  SELECT cur.poll_id, a.person_id FROM event_attendance a
  WHERE a.event_id = v.event_id AND a.status = 'present' AND a.left_at IS NULL
  ON CONFLICT (poll_id, person_id) DO NOTHING;
  UPDATE meeting_motions
  SET votes_for = v_for, votes_against = v_against, votes_abstain = v_abstain,
      result = CASE WHEN motion_passes(v_for, v_against, passing) THEN 'adopted' ELSE 'failed' END,
      updated_at = now(), updated_by = get_my_person_id()
  WHERE item_id = p_item_id;
END $$;

REVOKE ALL ON FUNCTION close_motion_vote(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION close_motion_vote(uuid) TO authenticated;

-- Calls off a vote that is still open (opened by mistake): its ballots go.
CREATE OR REPLACE FUNCTION cancel_motion_vote(p_item_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v record;
  v_poll uuid;
BEGIN
  SELECT * INTO v FROM motion_for_writing(p_item_id);
  SELECT mm.poll_id INTO v_poll FROM meeting_motions mm
  JOIN polls p ON p.id = mm.poll_id
  WHERE mm.item_id = p_item_id AND p.status = 'open';
  IF v_poll IS NULL THEN
    RAISE EXCEPTION 'Voting is not open on this motion' USING ERRCODE = '22023';
  END IF;
  UPDATE meeting_motions SET poll_id = NULL, how = 'voice', updated_at = now(),
         updated_by = get_my_person_id()
  WHERE item_id = p_item_id;
  DELETE FROM polls WHERE id = v_poll;
END $$;

REVOKE ALL ON FUNCTION cancel_motion_vote(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_motion_vote(uuid) TO authenticated;

-- A motion that leaves the agenda takes its open vote with it.
CREATE OR REPLACE FUNCTION meeting_motions_drop_open_poll()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM polls WHERE id = OLD.poll_id AND status = 'open';
  RETURN OLD;
END $$;

DROP TRIGGER IF EXISTS meeting_motions_drop_open_poll ON meeting_motions;
CREATE TRIGGER meeting_motions_drop_open_poll
  AFTER DELETE ON meeting_motions
  FOR EACH ROW WHEN (OLD.poll_id IS NOT NULL)
  EXECUTE FUNCTION meeting_motions_drop_open_poll();

-- A meeting cannot end, and its minutes cannot be published, with a vote open.
CREATE OR REPLACE FUNCTION meeting_minutes_no_open_vote()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.adjourned_at IS NOT NULL AND OLD.adjourned_at IS NULL
      OR NEW.status = 'published' AND OLD.status <> 'published')
     AND EXISTS (
       SELECT 1 FROM meeting_motions mm
       JOIN meeting_items i ON i.id = mm.item_id
       JOIN meeting_sections s ON s.id = i.section_id
       JOIN polls p ON p.id = mm.poll_id
       WHERE s.event_id = NEW.event_id AND p.status = 'open'
     ) THEN
    RAISE EXCEPTION 'A vote is still open. Close it first' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS meeting_minutes_no_open_vote ON meeting_minutes;
CREATE TRIGGER meeting_minutes_no_open_vote
  BEFORE UPDATE ON meeting_minutes
  FOR EACH ROW EXECUTE FUNCTION meeting_minutes_no_open_vote();

-- The motions of a meeting as the viewer may see them.
--   Writers: everything, plus the members present to pick from.
--   Readers of the published minutes: everything recorded.
--   Other members of the group: only a vote that is open right now.
--   A closed section's motions only for those who read closed sections.
CREATE OR REPLACE FUNCTION get_meeting_motions(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  e events;
  v_write boolean;
  v_read boolean;
  v_closed boolean;
BEGIN
  SELECT * INTO e FROM events WHERE id = p_event_id;
  IF e.id IS NULL OR v_me IS NULL OR e.group_id NOT IN (SELECT get_my_group_ids()) THEN
    RETURN NULL;
  END IF;
  v_write := can_write_minutes(p_event_id);
  v_read := v_write OR can_read_minutes(p_event_id);
  v_closed := can_read_closed_sections(p_event_id);
  RETURN jsonb_build_object(
    'in_the_room', is_in_the_room(p_event_id, v_me),
    'present', CASE WHEN v_write THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name) ORDER BY p.full_name, p.id)
      FROM event_attendance a JOIN persons p ON p.id = a.person_id
      WHERE a.event_id = p_event_id AND a.status = 'present'
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'motions', coalesce((
      SELECT jsonb_object_agg(i.id, jsonb_build_object(
        'title', i.title,
        'wording', mm.wording,
        'moved_by', mm.moved_by, 'moved_by_name', mv.full_name,
        'seconded_by', mm.seconded_by, 'seconded_by_name', sc.full_name,
        'how', coalesce(mm.how, 'voice'),
        'passing', coalesce(mm.passing, 'majority'),
        'votes_for', mm.votes_for, 'votes_against', mm.votes_against,
        'votes_abstain', mm.votes_abstain,
        'result', mm.result,
        'vote_open', coalesce(pl.status = 'open', false),
        'secret', coalesce(pl.vote_privacy = 'private', false),
        'ballots', CASE WHEN pl.status = 'open' AND v_write
                        THEN (SELECT count(*) FROM votes x WHERE x.poll_id = pl.id) END,
        'in_the_room', CASE WHEN pl.status = 'open' AND v_write THEN (
            SELECT count(*) FROM event_attendance a
            WHERE a.event_id = p_event_id AND a.status = 'present' AND a.left_at IS NULL) END,
        'i_voted', pl.id IS NOT NULL AND EXISTS (
            SELECT 1 FROM votes x WHERE x.poll_id = pl.id AND x.person_id = v_me)
      ))
      FROM meeting_items i
      JOIN meeting_sections s ON s.id = i.section_id
      LEFT JOIN meeting_motions mm ON mm.item_id = i.id
      LEFT JOIN polls pl ON pl.id = mm.poll_id
      LEFT JOIN persons mv ON mv.id = mm.moved_by
      LEFT JOIN persons sc ON sc.id = mm.seconded_by
      WHERE s.event_id = p_event_id AND i.kind = 'motion'
        AND (NOT s.is_closed OR v_closed)
        AND (v_read OR pl.status = 'open')
    ), '{}'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION get_meeting_motions(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_meeting_motions(uuid) TO authenticated;
