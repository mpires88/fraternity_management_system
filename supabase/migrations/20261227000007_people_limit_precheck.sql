-- Phase 28.8: ask "is there room?" before a new member is created.
--
-- Adding a member makes a person record first and the membership second.
-- With a plan that counts every current member (28.6), the limit refused
-- the membership after the person record already existed. This lets the
-- app ask first. The trigger stays as the real guard; this only gives the
-- same refusal earlier, before anything is written.
--
-- Returns the refusal sentence (marked PEOPLE_LIMIT, as the trigger's is),
-- or NULL when the person may be added. p_person_id is NULL for someone new.
CREATE FUNCTION people_limit_refusal(
  p_group_id uuid, p_person_id uuid, p_role_type_id uuid, p_status_id uuid
) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s group_subscriptions%ROWTYPE;
  v_counts boolean;
  v_covers integer;
  v_people integer;
BEGIN
  IF NOT (is_platform_admin() OR p_group_id IN (SELECT get_my_group_ids())) THEN
    RETURN NULL;
  END IF;
  IF (SELECT people_limit_enabled FROM platform_settings LIMIT 1) IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  SELECT * INTO s FROM group_subscriptions WHERE group_id = p_group_id;
  IF NOT FOUND OR s.included_people IS NULL THEN
    RETURN NULL;
  END IF;
  -- would this role and standing count?
  SELECT sd.slug <> 'expelled'
         AND (rt.access_level = 'full'
              OR (s.people_counted = 'everyone' AND sd.slug NOT IN ('alumni', 'alumni_brother')))
    INTO v_counts
  FROM role_types rt, status_definitions sd
  WHERE rt.id = p_role_type_id AND sd.id = p_status_id;
  IF v_counts IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  -- someone who already counts adds nobody
  IF p_person_id IS NOT NULL AND subscription_person_counted(p_group_id, p_person_id, NULL, NULL) THEN
    RETURN NULL;
  END IF;
  v_covers := s.included_people + s.approved_extra_blocks * s.extra_block_size;
  v_people := subscription_people_count(p_group_id) + 1;
  IF v_people > v_covers THEN
    RETURN format('PEOPLE_LIMIT: This group''s plan covers %s %s, and this would make %s. An admin of the group can approve more in Settings, under Subscription.',
      v_covers, subscription_people_words(p_group_id), v_people);
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION people_limit_refusal(uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION people_limit_refusal(uuid, uuid, uuid, uuid) TO authenticated;
