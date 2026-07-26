-- ============================================================================
-- Universities readiness pass before Phase 16 onboarding uses the table.
--
-- The Phase 16 chapter-onboarding wizard picks/creates the university, and
-- the go-to-market model is one license per school — so the table must not
-- accumulate duplicates, and matching by email domain (@mit.edu → MIT) is
-- the natural key for auto-affiliation. Also: reads were anonymous, updates
-- had no WITH CHECK, deletes had an audit trigger but no policy, and name
-- accepted empty strings.
-- ============================================================================

-- One row per school (case/whitespace-insensitive)
CREATE UNIQUE INDEX universities_name_unique
  ON universities (lower(btrim(name)));

ALTER TABLE universities
  ADD CONSTRAINT universities_name_check CHECK (btrim(name) <> '');

-- Email domain for school-address matching ("mit.edu", no @). Unique when
-- set — two schools cannot claim the same domain.
ALTER TABLE universities
  ADD COLUMN email_domain text
  CHECK (email_domain IS NULL OR email_domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$');

CREATE UNIQUE INDEX universities_email_domain_unique
  ON universities (lower(email_domain))
  WHERE email_domain IS NOT NULL;

-- Reference data for logged-in users, not the anonymous API surface
DROP POLICY "universities_select" ON universities;
CREATE POLICY "universities_select" ON universities
  FOR SELECT TO authenticated USING (true);

DROP POLICY "universities_update" ON universities;
CREATE POLICY "universities_update" ON universities
  FOR UPDATE
  USING (EXISTS (SELECT 1 FROM platform_admins WHERE id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM platform_admins WHERE id = (SELECT auth.uid())));

-- Platform admins can remove a mistaken row; the organizations FK blocks
-- deleting a university any org is affiliated with
CREATE POLICY "universities_delete" ON universities
  FOR DELETE
  USING (EXISTS (SELECT 1 FROM platform_admins WHERE id = (SELECT auth.uid())));
