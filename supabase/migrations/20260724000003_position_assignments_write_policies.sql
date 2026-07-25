-- ============================================================================
-- Phase 15 review fix: position_assignments had NO write policies — only a
-- select policy (20260402000002). The write-policy sweep (20260706000001)
-- covered positions but skipped assignments, so the rollover wizard's bulk
-- turnover no-oped silently on UPDATE and was rejected on INSERT for every
-- user. Officer turnover is admin work; gate all writes on the group's
-- full-access admins, and audit it — who ended/created officer terms is
-- exactly what data_change_log is for.
-- ============================================================================

CREATE POLICY "position_assignments_insert" ON position_assignments
  FOR INSERT WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

CREATE POLICY "position_assignments_update" ON position_assignments
  FOR UPDATE USING (group_id IN (SELECT get_my_admin_group_ids()))
  WITH CHECK (group_id IN (SELECT get_my_admin_group_ids()));

CREATE POLICY "position_assignments_delete" ON position_assignments
  FOR DELETE USING (group_id IN (SELECT get_my_admin_group_ids()));

DROP TRIGGER IF EXISTS position_assignments_audit ON position_assignments;
CREATE TRIGGER position_assignments_audit
  AFTER UPDATE OR DELETE ON position_assignments
  FOR EACH ROW EXECUTE FUNCTION log_data_change();
