-- Phase 14.4 prep: add columns needed for contract template variables
--
-- organizations: legal_name (full entity name for contracts),
--                university_name (affiliated institution)
-- person_sensitive_details: zip_code (permanent address)

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS university_name text;

ALTER TABLE person_sensitive_details
  ADD COLUMN IF NOT EXISTS zip_code text;
