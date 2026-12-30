-- Phase 29.3: the private bucket for chore photos, and its rules.
-- (Not loaded by the offline test database, which has no file storage.
-- The two functions the rules call are tested in 20261228000003.)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('chore-photos', 'chore-photos', false, 4194304, ARRAY['image/jpeg'])  -- 4 MB, JPEG only
ON CONFLICT (id) DO UPDATE SET
  public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Add a photo only for my own turn or claim, while it can still be marked done.
CREATE POLICY "chore_photos_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chore-photos' AND chore_photo_can_add(name));

-- See a photo: the person who took it and the house managers. Nobody else.
CREATE POLICY "chore_photos_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'chore-photos' AND chore_photo_can_see(name));

-- No update or delete rule: a photo cannot be swapped or removed afterwards.

-- The real freshness check: the file is in the bucket and was added in the
-- last 15 minutes, so an old photo cannot be handed in for today's chore.
CREATE OR REPLACE FUNCTION chore_photo_is_fresh(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'chore-photos' AND o.name = p_path
      AND o.created_at > now() - interval '15 minutes');
$$;
REVOKE ALL ON FUNCTION chore_photo_is_fresh(text) FROM PUBLIC, anon, authenticated;
