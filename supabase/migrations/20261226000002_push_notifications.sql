-- Phase 27.3: phone notifications (web push).
--
-- The notifications that appear under the bell can also be sent to a
-- person's phone or browser. Off for the whole site until a platform
-- admin turns it on, and even then nothing is sent until the server has
-- its keys, so an unfinished setup never shows an error (same idea as
-- the email switches).
--
-- A subscription is one browser on one device. Each person chooses per
-- device and can turn it off again.

ALTER TABLE platform_settings
  ADD COLUMN IF NOT EXISTS push_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  -- the address the browser's push service gave this device
  endpoint text NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(endpoint) <= 2000),
  p256dh text NOT NULL CHECK (length(p256dh) BETWEEN 1 AND 300),
  auth text NOT NULL CHECK (length(auth) BETWEEN 1 AND 300),
  user_agent text CHECK (user_agent IS NULL OR length(user_agent) <= 400),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_person_idx ON push_subscriptions (person_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- A person sees their own devices. Nobody else does, admins included:
-- the keys are what lets the server write to that device.
DROP POLICY IF EXISTS push_subscriptions_select ON push_subscriptions;
CREATE POLICY push_subscriptions_select ON push_subscriptions FOR SELECT
  USING (person_id = (SELECT get_my_person_id()));

-- Written only through the functions below; sent to only by the server.
REVOKE ALL ON push_subscriptions FROM anon, authenticated;
GRANT SELECT ON push_subscriptions TO authenticated;
GRANT ALL ON push_subscriptions TO service_role;

-- "Notify me on this device". A device belongs to whoever turned it on
-- last: if someone else used this browser before, their row is replaced,
-- so their notifications stop arriving here.
CREATE OR REPLACE FUNCTION save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := get_my_person_id();
  v_id uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;
  DELETE FROM push_subscriptions WHERE endpoint = p_endpoint;
  INSERT INTO push_subscriptions (person_id, endpoint, p256dh, auth, user_agent)
  VALUES (v_me, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 400))
  RETURNING id INTO v_id;
  -- keep the newest ten devices per person
  DELETE FROM push_subscriptions
  WHERE person_id = v_me AND id NOT IN (
    SELECT id FROM push_subscriptions WHERE person_id = v_me
    ORDER BY created_at DESC, id LIMIT 10);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION save_push_subscription(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_push_subscription(text, text, text, text) TO authenticated;

-- Turning it off on this device, or signing out of it.
CREATE OR REPLACE FUNCTION delete_push_subscription(p_endpoint text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n int;
BEGIN
  DELETE FROM push_subscriptions
  WHERE endpoint = p_endpoint AND person_id = (SELECT get_my_person_id());
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END;
$$;
REVOKE ALL ON FUNCTION delete_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION delete_push_subscription(text) TO authenticated;
