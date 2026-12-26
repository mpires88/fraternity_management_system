-- Phase 28.3: what an overdue payment does to a group.
--
-- Off by default. When a platform admin turns it on, a group whose
-- subscription is past due goes through three stages, counted from the
-- day it became overdue: a warning, then read-only, then locked. Each
-- group stands on its own: a housing corporation falling behind does not
-- touch the chapter. A cancelled subscription locks the group at the end
-- of the period it paid for (`renews_on`), or at once if none is recorded.
-- Nothing is ever deleted.

ALTER TABLE platform_settings
  ADD COLUMN lapse_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN lapse_read_only_days integer NOT NULL DEFAULT 14
    CHECK (lapse_read_only_days BETWEEN 0 AND 365),
  ADD COLUMN lapse_lock_days integer NOT NULL DEFAULT 45
    CHECK (lapse_lock_days BETWEEN 0 AND 730),
  ADD CONSTRAINT platform_settings_lapse_order CHECK (lapse_lock_days >= lapse_read_only_days);

-- Where a group stands. 'ok' unless the switch is on and the group is
-- past due or cancelled. Only the group's own people and platform admins get a real
-- answer; anyone else is told 'ok'.
CREATE FUNCTION group_lapse(p_group_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_enabled boolean;
  v_read_only integer;
  v_lock integer;
  v_since date;
  v_status text;
  v_ends date;
  v_today date;
  v_stage text;
BEGIN
  IF NOT (p_group_id IN (SELECT get_my_group_ids()) OR is_platform_admin()) THEN
    RETURN jsonb_build_object('stage', 'ok');
  END IF;
  SELECT lapse_enabled, lapse_read_only_days, lapse_lock_days
    INTO v_enabled, v_read_only, v_lock FROM platform_settings LIMIT 1;
  IF v_enabled IS NOT TRUE THEN
    RETURN jsonb_build_object('stage', 'ok');
  END IF;
  SELECT status, past_due_since, renews_on INTO v_status, v_since, v_ends
    FROM group_subscriptions WHERE group_id = p_group_id;
  IF v_status = 'cancelled' THEN
    IF v_ends IS NOT NULL AND group_today(p_group_id) < v_ends THEN
      RETURN jsonb_build_object('stage', 'warning', 'reason', 'cancelled', 'locks_on', v_ends);
    END IF;
    RETURN jsonb_build_object('stage', 'locked', 'reason', 'cancelled');
  END IF;
  IF v_status IS DISTINCT FROM 'past_due' OR v_since IS NULL THEN
    RETURN jsonb_build_object('stage', 'ok');
  END IF;
  v_today := group_today(p_group_id);
  v_stage := CASE
    WHEN v_today >= v_since + v_lock THEN 'locked'
    WHEN v_today >= v_since + v_read_only THEN 'read_only'
    ELSE 'warning'
  END;
  RETURN jsonb_build_object(
    'stage', v_stage,
    'reason', 'overdue',
    'past_due_since', v_since,
    'read_only_on', v_since + v_read_only,
    'locks_on', v_since + v_lock
  );
END;
$$;
REVOKE ALL ON FUNCTION group_lapse(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION group_lapse(uuid) TO authenticated;
