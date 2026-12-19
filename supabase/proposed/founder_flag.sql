-- PROPOSED, NOT APPLIED. Marks a chapter's founders.
--
-- User rule (2026-12-11): "brothers should have a big brother unless they were
-- one of the original founders." Being a founder is a fact about a person IN A
-- GROUP (persons are platform-level), so the flag lives on the membership.
--
-- After adopting: `npm run types:db`, then pass the founders' person ids to
-- buildFamilyLines() in app/(app)/[parent]/[org]/[group]/members/family-lines/page.tsx
-- and add the checkbox to the edit-member dialog (admins only).
--
-- Who can set it: whoever may update a membership row. That is admins only
-- once membership_write_hardening.sql is applied — adopt that file first, or a
-- member could mark himself a founder.

ALTER TABLE public.group_memberships
  ADD COLUMN is_founder boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.group_memberships.is_founder IS
  'True for the original founders of this group: the only brothers expected to have no big brother (persons.big_id).';
