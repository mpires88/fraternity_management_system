-- ============================================================================
-- Phase 16.3: platform_admins becomes manageable in-app.
--
-- Until now the table had a self-check select policy only (20260707000008)
-- and no write policies — admins were added by hand in SQL. Now: admins can
-- list each other and invite/revoke through the app; everyone else can still
-- only confirm their own (non-)membership. The "cannot remove the last
-- admin" guard is a BEFORE DELETE trigger, not an app check (review
-- tightening #3) — it also stops a service-role script from emptying the
-- table by accident.
-- ============================================================================

DROP POLICY "platform_admins_select" ON platform_admins;
CREATE POLICY "platform_admins_select" ON platform_admins
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR is_platform_admin());

CREATE POLICY "platform_admins_insert" ON platform_admins
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());

CREATE POLICY "platform_admins_delete" ON platform_admins
  FOR DELETE TO authenticated
  USING (is_platform_admin());

-- No UPDATE policy: rows are add/remove only (id is the auth uid, email is
-- informational at insert time).

CREATE OR REPLACE FUNCTION prevent_last_platform_admin()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM platform_admins) <= 1 THEN
    RAISE EXCEPTION 'Cannot remove the last platform admin';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER platform_admins_last_guard
  BEFORE DELETE ON platform_admins
  FOR EACH ROW EXECUTE FUNCTION prevent_last_platform_admin();

CREATE TRIGGER platform_admins_audit
  AFTER UPDATE OR DELETE ON platform_admins
  FOR EACH ROW EXECUTE FUNCTION log_data_change();
