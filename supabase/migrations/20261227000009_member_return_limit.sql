-- Phase 28.10: a group may bring back two people in any 90 days.
--
-- Owner, 2026-12-29. This replaces the rule of 28.9 ("making someone an
-- alumnus is permanent; only a platform admin can undo it"). The aim is the
-- same: a chapter must not shrink its bill for the summer and restore
-- everyone in the autumn. But a mistake should not need a platform admin.
--
-- A "return" is a person going from not billed to billed in a group:
--   * from alumni or expelled to any other standing,
--   * a membership that had ended being opened again,
--   * a person with an earlier record in the group being added afresh.
-- (The last two close the gap left by 28.9: removing a current member
-- and adding them again.)
-- A group's own admins may make two returns in any 90 days. A platform
-- admin is not limited and is not counted. Someone who still has another
-- billed record in the group (a second role) is not returning.
-- Server-side work with no signed-in person passes, as before.

DROP TRIGGER group_memberships_alumni_final ON group_memberships;
DROP FUNCTION alumni_is_final();

CREATE TABLE membership_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  returned_at timestamptz NOT NULL DEFAULT now(),
  returned_by uuid REFERENCES persons(id) ON DELETE SET NULL
);
CREATE INDEX membership_returns_group_idx ON membership_returns (group_id, returned_at);
ALTER TABLE membership_returns ENABLE ROW LEVEL SECURITY;
-- Read by the group's admins and platform admins. Written only by the trigger.
CREATE POLICY membership_returns_select ON membership_returns FOR SELECT
  USING (is_platform_admin() OR group_id IN (SELECT get_my_admin_group_ids()));
REVOKE ALL ON membership_returns FROM PUBLIC, anon, authenticated;
GRANT SELECT ON membership_returns TO authenticated;

CREATE FUNCTION member_return_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_slug text;
  v_was_billed boolean := false;
  v_used integer;
BEGIN
  IF auth.uid() IS NULL OR is_platform_admin() THEN
    RETURN NEW;
  END IF;
  -- is the new record billed?
  IF NEW.ended_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  SELECT slug INTO v_slug FROM status_definitions WHERE id = NEW.status_id;
  IF v_slug IS NULL OR v_slug IN ('alumni', 'alumni_brother', 'expelled') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT OLD.ended_at IS NULL AND sd.slug NOT IN ('alumni', 'alumni_brother', 'expelled')
      INTO v_was_billed FROM status_definitions sd WHERE sd.id = OLD.status_id;
    IF v_was_billed IS TRUE THEN
      RETURN NEW;
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM group_memberships gm
                     WHERE gm.group_id = NEW.group_id AND gm.person_id = NEW.person_id) THEN
    RETURN NEW;  -- someone new to the group
  END IF;

  -- still billed through another record: nobody is coming back
  IF EXISTS (
    SELECT 1 FROM group_memberships gm JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = NEW.group_id AND gm.person_id = NEW.person_id
      AND gm.id IS DISTINCT FROM NEW.id AND gm.ended_at IS NULL
      AND sd.slug NOT IN ('alumni', 'alumni_brother', 'expelled')
  ) THEN
    RETURN NEW;
  END IF;

  -- one group at a time, so two admins cannot both take the last place
  PERFORM pg_advisory_xact_lock(hashtext('member_return:' || NEW.group_id::text));
  SELECT count(*) INTO v_used FROM membership_returns
   WHERE group_id = NEW.group_id AND returned_at > now() - interval '90 days';
  IF v_used >= 2 THEN
    RAISE EXCEPTION 'This group has already brought 2 people back as current members in the last 90 days. A platform admin can bring back more; use Feedback to ask.';
  END IF;
  INSERT INTO membership_returns (group_id, person_id, returned_by)
  VALUES (NEW.group_id, NEW.person_id, (SELECT id FROM persons WHERE auth_user_id = auth.uid() LIMIT 1));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION member_return_limit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER group_memberships_return_limit
  BEFORE INSERT OR UPDATE OF status_id, ended_at ON group_memberships
  FOR EACH ROW EXECUTE FUNCTION member_return_limit();
