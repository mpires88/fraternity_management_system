-- Phase 19.3: a person's own time zone. APPROVED by the user 2026-12-16
-- ("Setting + device"): brothers work from all over the country over breaks.
--
-- NULL = not set: the app uses the device's zone, and server-side output
-- (emails, reminders) uses the chapter's zone (groups.settings.general.time_zone).
-- The value is an IANA name (e.g. 'America/Los_Angeles'), validated against the
-- runtime's zone list in the app (lib/validations); the CHECK here only keeps
-- out garbage. Writes go through the existing persons_update policy (self, or
-- an admin of a group the person belongs to) and persons_guard trigger.

ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS time_zone text;

ALTER TABLE persons
  DROP CONSTRAINT IF EXISTS persons_time_zone_format;
ALTER TABLE persons
  ADD CONSTRAINT persons_time_zone_format CHECK (
    time_zone IS NULL
    OR (length(time_zone) <= 64 AND time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$')
  );

COMMENT ON COLUMN persons.time_zone IS
  'IANA time zone the person reads times in; NULL = device zone in the app, chapter zone in emails (Phase 19).';
