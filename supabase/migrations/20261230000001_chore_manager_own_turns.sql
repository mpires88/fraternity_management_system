-- Phase 29.7: a house manager and their own chores.
--
-- Owner, 2026-12-30: a house manager cannot give a chore to themselves.
-- Another manager can give them one, and then another manager checks it.
--
-- As built:
--   * giving out a turn by hand to yourself is refused;
--   * adding yourself to a chore's rotation is refused (someone already on
--     the list stays when they later edit the chore);
--   * checking off, sending back, marking missed, excusing (or taking back
--     the excuse of) your own turn is refused;
--   * checking or turning down your own pick-up is refused;
--   * deciding a swap you are part of is refused.
--
-- Not limited: marking your own turn done, swapping, and picking up a missed
-- chore, which every member can do. Work with no signed-in person (the timer,
-- the service role) passes: the app records misses and fills in rotations.
--
-- Enforced by triggers, so it holds whichever function makes the change.

CREATE FUNCTION chore_turn_own_rules() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  IF v_me IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- planned_for is set on the turns the schedule fills in; a turn given
    -- out by hand has none.
    IF NEW.person_id = v_me AND NEW.planned_for IS NULL THEN
      RAISE EXCEPTION 'You cannot give a chore to yourself. Another house manager can give you one.';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.person_id IS DISTINCT FROM v_me OR OLD.person_id IS DISTINCT FROM v_me THEN
    RETURN NEW;
  END IF;

  IF NEW.checked_by = v_me AND NEW.checked_at IS DISTINCT FROM OLD.checked_at THEN
    RAISE EXCEPTION 'You cannot check off your own chore. Another house manager has to check it.';
  END IF;
  IF NEW.sent_back_by = v_me AND NEW.sent_back_at IS DISTINCT FROM OLD.sent_back_at THEN
    RAISE EXCEPTION 'You cannot send back your own chore. Another house manager has to check it.';
  END IF;
  IF NEW.missed_by = v_me AND NEW.missed_at IS DISTINCT FROM OLD.missed_at THEN
    RAISE EXCEPTION 'You cannot mark your own chore missed. Another house manager has to.';
  END IF;
  IF NEW.excused_at IS DISTINCT FROM OLD.excused_at THEN
    RAISE EXCEPTION 'You cannot excuse your own miss, or take the excuse back. Another house manager has to.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER chore_turn_own_rules
  BEFORE INSERT OR UPDATE ON chore_turns
  FOR EACH ROW EXECUTE FUNCTION chore_turn_own_rules();

CREATE FUNCTION chore_rotation_own_rules() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  IF v_me IS NULL OR NOT (v_me = ANY (coalesce(NEW.rotation, '{}'))) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND v_me = ANY (coalesce(OLD.rotation, '{}')) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'You cannot put yourself on a chore''s list. Another house manager can add you.';
END;
$$;

CREATE TRIGGER chore_rotation_own_rules
  BEFORE INSERT OR UPDATE OF rotation ON chores
  FOR EACH ROW EXECUTE FUNCTION chore_rotation_own_rules();

CREATE FUNCTION chore_pickup_own_rules() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  IF v_me IS NULL OR NEW.person_id IS DISTINCT FROM v_me THEN
    RETURN NEW;
  END IF;
  IF NEW.checked_by = v_me AND NEW.checked_at IS DISTINCT FROM OLD.checked_at THEN
    RAISE EXCEPTION 'You cannot check off a chore you picked up yourself. Another house manager has to check it.';
  END IF;
  IF NEW.refused_by = v_me AND NEW.refused_at IS DISTINCT FROM OLD.refused_at THEN
    RAISE EXCEPTION 'You cannot turn down a chore you picked up yourself. Another house manager has to check it.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER chore_pickup_own_rules
  BEFORE UPDATE ON chore_pickups
  FOR EACH ROW EXECUTE FUNCTION chore_pickup_own_rules();

CREATE FUNCTION chore_swap_own_rules() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_me uuid := get_my_person_id();
BEGIN
  IF v_me IS NOT NULL AND NEW.decided_by = v_me
     AND NEW.decided_at IS DISTINCT FROM OLD.decided_at
     AND v_me IN (NEW.from_person_id, NEW.to_person_id) THEN
    RAISE EXCEPTION 'You cannot decide a swap you are part of. Another house manager has to.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER chore_swap_own_rules
  BEFORE UPDATE ON chore_swaps
  FOR EACH ROW EXECUTE FUNCTION chore_swap_own_rules();

REVOKE ALL ON FUNCTION chore_turn_own_rules() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION chore_rotation_own_rules() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION chore_pickup_own_rules() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION chore_swap_own_rules() FROM PUBLIC, anon, authenticated;
