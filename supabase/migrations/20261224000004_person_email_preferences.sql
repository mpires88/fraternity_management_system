-- Phase 25.4: a person says which of their emails is the main one, and
-- marks one they no longer use. An email is never deleted this way: it
-- stays on the profile, so the chapter keeps its record and can still
-- match an old address.
--
--   persons.primary_email             'school' | 'personal' | null (not chosen)
--   persons.school_email_inactive     true = no longer used
--   persons.personal_email_inactive   true = no longer used
--
-- The site writes to the primary email first and never to one marked as
-- no longer used. The existing persons_update policy applies: the person
-- themselves, or an admin who may edit their profile.

ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS primary_email text,
  ADD COLUMN IF NOT EXISTS school_email_inactive boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS personal_email_inactive boolean NOT NULL DEFAULT false;

ALTER TABLE persons DROP CONSTRAINT IF EXISTS persons_primary_email_check;
ALTER TABLE persons ADD CONSTRAINT persons_primary_email_check CHECK (
  primary_email IS NULL
  OR (primary_email = 'school' AND NOT school_email_inactive)
  OR (primary_email = 'personal' AND NOT personal_email_inactive AND personal_email IS NOT NULL)
);
