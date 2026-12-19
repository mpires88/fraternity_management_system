-- ============================================================================
-- Prospect photos: scope reads to the prospect's own group, add limits.
--
-- prospect_photos_select shipped as `USING (bucket_id = 'prospect-photos')`,
-- i.e. every logged-in user platform-wide could read any chapter's prospect
-- headshots (CLAUDE.md recurring finding #4; same defect the receipts and
-- issue-photos buckets shipped with). User rule, 2026-12-10: only brothers in
-- the chapter may see its prospects.
--
-- Reads are now limited to the uploader and to members of the group the
-- photo's prospect belongs to — the same audience as prospects_select.
-- NOT covered by the offline harness (it has no storage schema); verified
-- against the hosted project with users in different groups after applying.
-- ============================================================================

DROP POLICY "prospect_photos_select" ON storage.objects;
CREATE POLICY "prospect_photos_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'prospect-photos'
    AND (
      -- Own uploads (needed between upload and attaching to the prospect)
      (storage.foldername(name))[1] = (SELECT get_my_person_id())::text
      -- Member of the group the photo's prospect belongs to
      OR EXISTS (
        SELECT 1 FROM prospects p
        -- qualified: a future prospects.name column must not shadow the object name
        WHERE p.photo_path = objects.name
          AND p.group_id IN (SELECT get_my_group_ids())
      )
    )
  );

UPDATE storage.buckets
SET file_size_limit = 5242880, -- 5 MB (client resizes to 512px JPEG first)
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'prospect-photos';
