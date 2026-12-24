-- Phase 25.3: the platform admin can edit what the invite emails say.
--
-- platform_settings.email_templates holds a subject and a body per kind
-- of email ('invite', 'declined'). A kind that is absent uses the wording
-- built into the app, so an empty object means "all original".
-- The existing platform_settings policies apply: anyone signed in may
-- read it, only platform admins may change it.

ALTER TABLE platform_settings
  ADD COLUMN IF NOT EXISTS email_templates jsonb NOT NULL DEFAULT '{}'::jsonb;
