-- Phase 28.9: two starting prices, and making someone an alumnus is final.
--
-- Owner, 2026-12-29:
--   * Complete is $5 a member a month, so a year paid up front (ten
--     months' price) is $50 a member.
--   * Oversight (a housing corporation with the full view) is $100 a
--     month: $1,000 a year paid up front.
--   * Chapters must not shrink their bill for the summer by marking
--     members as alumni and bringing them back. So the change to alumni
--     is permanent for the group's own admins: only a platform admin can
--     make an alumnus a current member again.

UPDATE subscription_plans SET price_per_member_cents = 500, minimum_cents = 12500, updated_at = now()
 WHERE name = 'Complete' AND applies_to = 'primary' AND price_per_member_cents = 450;
UPDATE subscription_plans SET flat_price_cents = 10000, updated_at = now()
 WHERE name = 'Oversight' AND applies_to = 'secondary' AND flat_price_cents = 5000;

-- ── Alumni stay alumni ───────────────────────────────────────────────────
-- "Alumnus" is the built-in alumni standing. A change away from it to a
-- standing that is billed (anything but alumni or expelled) is refused
-- unless a platform admin makes it. The same goes for adding the person
-- to the group afresh as a current member while they have an alumni
-- record there, which would be the way round.
-- Server-side work with no signed-in person (setup, imports) is let through.
CREATE FUNCTION alumni_is_final() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_new text;
  v_was_alumni boolean;
BEGIN
  IF auth.uid() IS NULL OR is_platform_admin() THEN
    RETURN NEW;
  END IF;
  SELECT slug INTO v_new FROM status_definitions WHERE id = NEW.status_id;
  IF v_new IS NULL OR v_new IN ('alumni', 'alumni_brother', 'expelled') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    SELECT slug IN ('alumni', 'alumni_brother') INTO v_was_alumni
      FROM status_definitions WHERE id = OLD.status_id;
  ELSE
    SELECT EXISTS (
      SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
      WHERE gm.group_id = NEW.group_id AND gm.person_id = NEW.person_id
        AND sd.slug IN ('alumni', 'alumni_brother')
    ) INTO v_was_alumni;
  END IF;
  IF v_was_alumni IS TRUE THEN
    RAISE EXCEPTION 'Making someone an alumnus is permanent. Only a platform admin can make an alumnus a current member again; use Feedback to ask.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION alumni_is_final() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER group_memberships_alumni_final
  BEFORE INSERT OR UPDATE OF status_id ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION alumni_is_final();

-- The platform admin's way to do it. The table's own rules let only a
-- group's admins change a membership, so a platform admin who is not in
-- the group needs this. It changes the standing and nothing else.
CREATE FUNCTION platform_set_member_status(p_group_id uuid, p_person_id uuid, p_status_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can do this';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM status_definitions
                  WHERE id = p_status_id AND (group_id IS NULL OR group_id = p_group_id)) THEN
    RAISE EXCEPTION 'That status does not belong to this group';
  END IF;
  UPDATE group_memberships SET status_id = p_status_id
   WHERE group_id = p_group_id AND person_id = p_person_id AND ended_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN
    RAISE EXCEPTION 'That person has no current membership in this group';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION platform_set_member_status(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION platform_set_member_status(uuid, uuid, uuid) TO authenticated;
