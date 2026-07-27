-- ============================================================================
-- Phase 16.1: platform_settings — the single approved new table.
--
-- Platform-tier defaults that flow down through the settings hierarchy
-- (effective = group override ?? national override ?? platform default,
-- higher-tier `locked` wins — resolver in lib/utils/settings.ts, 16.2).
-- Singleton row enforced via a boolean primary key that must be true.
--
-- Also introduces the SQL-level is_platform_admin() helper (review
-- tightening #2): policies previously inlined the EXISTS against
-- platform_admins everywhere; new phase-16 policies use the helper.
--
-- NOTE: this table has no group_id, so its audit rows land in
-- data_change_log with a NULL group — expected; platform-tier changes are
-- operator actions, not group activity (review tightening #5).
-- ============================================================================

CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM platform_admins WHERE id = (SELECT auth.uid()))
$$;

GRANT EXECUTE ON FUNCTION is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION is_platform_admin() TO service_role;

CREATE TABLE platform_settings (
  id                  boolean PRIMARY KEY DEFAULT true CHECK (id), -- singleton
  product_name        text NOT NULL DEFAULT 'Chapter Management Platform'
                      CHECK (btrim(product_name) <> ''),
  logo_url            text,
  support_email       text,
  primary_domain      text,
  -- Default-on module set applied to newly provisioned groups (16.4)
  default_features    jsonb NOT NULL DEFAULT '{}',
  -- Platform-tier defaults that the resolver falls through to
  default_terminology jsonb NOT NULL DEFAULT '{}',
  default_governance  jsonb NOT NULL DEFAULT '{}',
  -- Billing groundwork ONLY — no billing tables, no payment surface (§12)
  plan_defaults       jsonb,
  -- auth.users id of the platform admin who last wrote (no FK: admins can
  -- be revoked without breaking history)
  updated_by          uuid,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- Defaults are non-secret and flow down to every tenant: all signed-in
-- users may read; only platform admins write. No DELETE policy — the
-- singleton row is permanent.
CREATE POLICY "platform_settings_select" ON platform_settings
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "platform_settings_insert" ON platform_settings
  FOR INSERT WITH CHECK (is_platform_admin());

CREATE POLICY "platform_settings_update" ON platform_settings
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());

CREATE TRIGGER platform_settings_audit
  AFTER UPDATE OR DELETE ON platform_settings
  FOR EACH ROW EXECUTE FUNCTION log_data_change();

GRANT SELECT ON platform_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON platform_settings TO authenticated;
GRANT ALL ON platform_settings TO service_role;

-- Seed the singleton with the current de-facto defaults
INSERT INTO platform_settings (id, product_name, default_features, default_terminology, default_governance)
VALUES (
  true,
  'Chapter Management Platform',
  '{"events": true, "recruitment": true, "members": true, "subgroups": true, "house": true, "budget": true, "issues": true}',
  '{}',
  '{"bid_vote_threshold": 0.667, "quorum": 0.5}'
);
