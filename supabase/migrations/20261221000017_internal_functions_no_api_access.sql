-- Internal functions were callable through the API by anyone.
--
-- Earlier migrations closed these with `REVOKE ALL ... FROM PUBLIC`. On
-- Supabase that is not enough: every new function in `public` is also
-- granted to `anon` and `authenticated` by name (default privileges), and
-- revoking from PUBLIC leaves those two grants in place. So each function
-- below, all SECURITY DEFINER and none checking the caller, could be run
-- with the public key alone -- `apply_requirement_change` among them, which
-- applies a proposed change without the vote.
--
-- They are only ever reached from other SECURITY DEFINER functions and from
-- triggers (which run as the owner), or by the service role. Nothing a
-- signed-in person runs directly -- no policy, view or invoker function --
-- calls them.
--
-- For new internal functions, write:
--   REVOKE ALL ON FUNCTION f(...) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION apply_requirement_change(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION attendance_rate_counts(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION attendance_rate_events(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION ensure_executive_board(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION generate_organization_code(uuid, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION group_general_choice(uuid, text, text[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION make_core_position(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION make_event_category_presets(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION recount_attendance_rate(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION recount_requirement_assignment(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION requirement_audience_person_ids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION requirement_change_notice(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION requirement_effective_managers() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION review_case_json(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION review_item_unfinished(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION sync_requirement_assignments(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION sync_requirements_on_audience_change() FROM PUBLIC, anon, authenticated;
