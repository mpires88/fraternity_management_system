-- Phase 21's functions are no longer callable with the public key.
--
-- Migrations 20261221000019-27 wrote `REVOKE ALL ... FROM PUBLIC` alone.
-- Supabase grants EXECUTE on every new function to `anon` and
-- `authenticated` by name, so that revoke left all of them callable through
-- the API by someone who is not signed in, and the internal ones by any
-- signed-in person (CLAUDE.md, recurring finding 7; same mistake as
-- 20261221000017 fixed for Phase 20).
--
-- Nothing here changes what a function does. `service_role` keeps its access.

-- == 1. Internal helpers: nobody calls these through the API ==================
-- Used only inside other SECURITY DEFINER functions, which run as the owner.
-- No policy, view or caller-rights function refers to them.
-- `run_minutes_reminders` is the daily run: service role only.

REVOKE ALL ON FUNCTION assert_approving_meeting(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION assert_minutes_writer(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION check_minutes_audience(uuid, text, uuid[], uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION is_in_the_room(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION make_meeting_sections(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION minutes_note_taker_ids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION motion_for_writing(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION position_holder_ids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION presiding_officer_ids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION run_minutes_reminders() FROM PUBLIC, anon, authenticated;

-- == 2. Trigger functions =====================================================
-- A trigger fires whatever the caller may execute; the grant only let people
-- call them directly.

REVOKE ALL ON FUNCTION event_attendance_meeting_times() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION events_make_agenda() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION groups_recount_rates_on_late_setting() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION guard_event_category_minutes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION meeting_minutes_lock_approved() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION meeting_minutes_no_open_vote() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION meeting_minutes_recount_rates() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION meeting_minutes_reset_reminders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION meeting_motions_drop_open_poll() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION votes_meeting_guard() FROM PUBLIC, anon, authenticated;

-- == 3. For signed-in people only =============================================
-- The app calls these, or policies and other functions do on a signed-in
-- person's behalf. Each still decides inside what the caller may see or do.
-- `can_run_event` and `get_event_roster` are from 20261221000014 and were
-- redefined by Phase 21.
-- `motion_passes` is plain arithmetic on three arguments and reads nothing.

REVOKE ALL ON FUNCTION add_minutes_correction(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION agenda_request_hours(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION agenda_requests_close_at(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION agenda_requests_open(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION approve_minutes(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION archive_meeting_template(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_assign_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_edit_agenda(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_read_closed_sections(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_read_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_run_event(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION can_write_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION cancel_motion_vote(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION cast_motion_vote(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION close_motion_vote(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION decide_agenda_request(uuid, boolean, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION end_meeting(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_agenda_event_ids(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_agenda_requests(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_agenda_vote_options(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_event_roster(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_meeting_agenda(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_meeting_arrivals(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_meeting_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_meeting_motions(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_minutes_approval(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_minutes_deadline(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_minutes_waiting(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION late_counts_as_present(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION minutes_due_at(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION minutes_publish_days(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION minutes_reader_ids(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION open_motion_vote(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION publish_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION request_agenda_time(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_meeting_agenda(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_meeting_template(uuid, uuid, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_minutes(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_motion(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_attendance_time(uuid, uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_meeting_times(uuid, timestamp with time zone, timestamp with time zone) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_minutes_taker(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION set_roll_call_taken(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION start_meeting(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION start_meeting_agenda(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION unapprove_minutes(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION unpublish_minutes(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION withdraw_agenda_request(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION motion_passes(integer, integer, text) FROM PUBLIC, anon;
