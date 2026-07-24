-- ============================================================================
-- Phase 13 review hardening (2026-07-23): close the holes found in the
-- issues schema review.
--
-- 1. issue-photos SELECT was bucket-wide for every authenticated user
--    platform-wide (same defect the receipts bucket shipped with and fixed
--    in 20260722000003) — safety-issue photos of house interiors were
--    readable across tenants. Reads are now scoped to the uploader and to
--    members of the issue's reporting/escalated groups; the bucket gains
--    size and MIME limits.
-- 2. issues_update pinned neither group_id nor escalated_to_group_id, so
--    via direct PostgREST an admin could escalate to ANY platform group
--    (granting them the issue + comment thread), an escalated group could
--    hijack the issue into its own group, or plant issues in a third
--    group's queue. A BEFORE trigger now freezes group_id/reported_by,
--    restricts escalation changes to the reporting group's managers, and
--    validates the target against the active 'oversees' relationship edge.
-- 3. Lifecycle guarantees the app relied on Zod for now hold at the DB:
--    resolved/wont_fix require a non-empty resolution note; resolved_at is
--    stamped/cleared consistently; assigned_to must belong to one of the
--    two groups; facility/room must belong to the issue's own organization.
-- ============================================================================

-- ── 1. issue-photos: scope reads, add limits ─────────────────────────────────

DROP POLICY "issue_photos_select" ON storage.objects;
CREATE POLICY "issue_photos_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'issue-photos'
    AND (
      -- Own uploads
      (storage.foldername(name))[1] = (SELECT get_my_person_id())::text
      -- Member of a group the photo's issue belongs to (reporting or
      -- escalated side)
      OR EXISTS (
        SELECT 1 FROM issues i
        WHERE name = ANY (i.photo_paths)
          AND (i.group_id IN (SELECT get_my_group_ids())
               OR i.escalated_to_group_id IN (SELECT get_my_group_ids()))
      )
    )
  );

UPDATE storage.buckets
SET file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
WHERE id = 'issue-photos';

-- ── 2 + 3. issues: integrity + lifecycle trigger ─────────────────────────────
-- SECURITY DEFINER: the guard must read group_memberships / the oversight
-- edge across both groups regardless of the actor's own RLS visibility.

CREATE OR REPLACE FUNCTION enforce_issue_integrity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org         uuid;
  v_is_reporting_manager boolean;
BEGIN
  -- Facility/room must belong to the issue's own organization
  IF NEW.facility_id IS NOT NULL THEN
    SELECT g.organization_id INTO v_org FROM groups g WHERE g.id = NEW.group_id;
    IF NOT EXISTS (
      SELECT 1 FROM facilities f
      WHERE f.id = NEW.facility_id AND f.organization_id = v_org
    ) THEN
      RAISE EXCEPTION 'That facility does not belong to this organization';
    END IF;
  END IF;
  IF NEW.room_id IS NOT NULL THEN
    IF NEW.facility_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM rooms r
      WHERE r.id = NEW.room_id AND r.facility_id = NEW.facility_id
    ) THEN
      RAISE EXCEPTION 'That room does not belong to the selected facility';
    END IF;
  END IF;

  -- Assignee must belong to the reporting or escalated group
  IF NEW.assigned_to IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM group_memberships gm
    WHERE gm.person_id = NEW.assigned_to
      AND gm.ended_at IS NULL
      AND gm.group_id IN (NEW.group_id, NEW.escalated_to_group_id)
  ) THEN
    RAISE EXCEPTION 'The assignee must be a member of the reporting or escalated group';
  END IF;

  -- Resolution discipline
  IF NEW.status IN ('resolved', 'wont_fix') THEN
    IF btrim(coalesce(NEW.resolution_note, '')) = '' THEN
      RAISE EXCEPTION 'A resolution note is required to resolve or close an issue';
    END IF;
    IF NEW.resolved_at IS NULL THEN
      NEW.resolved_at := now();
    END IF;
  ELSE
    NEW.resolved_at := NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Issues are born un-escalated and un-resolved
    IF NEW.escalated_to_group_id IS NOT NULL
       OR NEW.escalated_at IS NOT NULL
       OR NEW.escalated_by IS NOT NULL THEN
      RAISE EXCEPTION 'A new issue cannot start escalated';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE from here on. Service role / server jobs pass (app gate applies).
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.group_id <> OLD.group_id THEN
    RAISE EXCEPTION 'An issue cannot move to another group';
  END IF;
  IF NEW.reported_by <> OLD.reported_by THEN
    RAISE EXCEPTION 'The reporter cannot be changed';
  END IF;

  IF NEW.escalated_to_group_id IS DISTINCT FROM OLD.escalated_to_group_id THEN
    -- Only the REPORTING group's managers route the issue outward, and only
    -- along the active 'oversees' relationship edge (or back to null)
    v_is_reporting_manager :=
      OLD.group_id IN (SELECT get_my_admin_group_ids())
      OR OLD.group_id IN (SELECT get_my_module_admin_group_ids('house_manager'));
    IF NOT v_is_reporting_manager THEN
      RAISE EXCEPTION 'Only the reporting group''s managers can change escalation';
    END IF;
    IF NEW.escalated_to_group_id IS NOT NULL AND NOT EXISTS (
      SELECT 1
      FROM group_relationships gr
      JOIN org_relationship_types rt ON rt.id = gr.relationship_type_id
      WHERE gr.child_group_id = OLD.group_id
        AND gr.parent_group_id = NEW.escalated_to_group_id
        AND gr.status = 'active'
        AND rt.slug = 'oversees'
    ) THEN
      RAISE EXCEPTION 'Issues can only be escalated to the group that oversees this one';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER issues_integrity
  BEFORE INSERT OR UPDATE ON issues
  FOR EACH ROW EXECUTE FUNCTION enforce_issue_integrity();
