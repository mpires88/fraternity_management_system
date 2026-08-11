-- ============================================================================
-- Phase 10 adjustment: any group member may add a prospect
--
-- Adding a prospect is now an open, low-stakes act (like checking one in or
-- leaving feedback) — a brother who meets a PNM can enter them. Moving the
-- prospect through the pipeline (status, bid votes, conversion) stays gated on
-- get_my_module_admin_group_ids('rush') via the untouched update/delete
-- policies. Select was already open to all group members.
-- ============================================================================

DROP POLICY IF EXISTS "prospects_insert" ON prospects;

CREATE POLICY "prospects_insert" ON prospects
  FOR INSERT WITH CHECK (group_id IN (SELECT get_my_group_ids()));
