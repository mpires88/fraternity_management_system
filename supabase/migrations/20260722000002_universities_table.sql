-- Universities table: shared reference for org-level university affiliation.
-- Replaces the organizations.university_name text column with a proper FK.

CREATE TABLE universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  abbreviation text,
  city text,
  state text,
  country text NOT NULL DEFAULT 'US',
  website text,
  greek_life_office_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE universities ENABLE ROW LEVEL SECURITY;

-- Everyone can read universities (reference data)
CREATE POLICY "universities_select" ON universities
  FOR SELECT USING (true);

-- Platform admins can manage universities
CREATE POLICY "universities_insert" ON universities
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM platform_admins WHERE id = auth.uid())
  );

CREATE POLICY "universities_update" ON universities
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM platform_admins WHERE id = auth.uid())
  );

-- Add FK to organizations, drop the text column
ALTER TABLE organizations
  ADD COLUMN university_id uuid REFERENCES universities(id);

ALTER TABLE organizations
  DROP COLUMN IF EXISTS university_name;

-- Audit trigger
CREATE TRIGGER universities_audit
  AFTER UPDATE OR DELETE ON universities
  FOR EACH ROW EXECUTE FUNCTION log_data_change();
