-- Housing contracts run per-resident packages (user decision 2026-07-24):
-- one contract document + package per resident. The panel must find and roll
-- up all packages for a facility+term, and title-prefix matching (the shipped
-- approach) cannot do that. Nullable context columns — null for ordinary
-- (non-contract) signing packages.

ALTER TABLE document_packages
  ADD COLUMN facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL,
  ADD COLUMN term_id uuid REFERENCES terms(id) ON DELETE SET NULL;

CREATE INDEX idx_document_packages_context
  ON document_packages(group_id, facility_id, term_id)
  WHERE facility_id IS NOT NULL;
