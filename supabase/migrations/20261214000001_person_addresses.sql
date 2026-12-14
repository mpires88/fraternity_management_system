-- Person addresses: more than one per member, with history.
-- User 2026-12-12: "a member may have a current address (e.g. the chapter
-- house) AND a secondary mailing address (e.g. a parent's house)"; hold on
-- schema changes lifted 2026-12-14 ("go ahead with the address table").
--
-- * One OPEN address per (person, kind); older ones keep their dates
--   (starts_on / ended_on) as history. starts_on NULL = not known (backfill).
-- * Kinds: current, mailing. Add a kind by widening the CHECK.
-- * Same visibility as person_sensitive_details: the person + full-access
--   admins of a group they currently belong to (can_admin_view_person).
--   Oversight (Phase 18) does NOT widen this table.
-- * For house residents the app shows the room assignment's facility as the
--   current address; nothing here is derived.
-- * person_sensitive_details' address columns are left in place but no longer
--   read or written by the app (drop in a later migration).

CREATE TABLE person_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('current', 'mailing')),
  street_address text,
  street_address_2 text,
  city text,
  state text,
  zip_code text,
  country text,
  starts_on date,
  ended_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT person_addresses_dates CHECK (ended_on IS NULL OR starts_on IS NULL OR ended_on >= starts_on)
);

CREATE UNIQUE INDEX person_addresses_one_open_per_kind
  ON person_addresses (person_id, kind) WHERE ended_on IS NULL;
CREATE INDEX person_addresses_person_id_idx ON person_addresses (person_id);

ALTER TABLE person_addresses ENABLE ROW LEVEL SECURITY;

CREATE POLICY person_addresses_select ON person_addresses FOR SELECT
USING (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

CREATE POLICY person_addresses_insert ON person_addresses FOR INSERT
WITH CHECK (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

CREATE POLICY person_addresses_update ON person_addresses FOR UPDATE
USING (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id))
WITH CHECK (person_id = (SELECT get_my_person_id()) OR can_admin_view_person(person_id));

-- History is removed only by an officer; a member ends an address instead.
CREATE POLICY person_addresses_delete ON person_addresses FOR DELETE
USING (can_admin_view_person(person_id));

-- Identity is frozen for end users (CLAUDE.md recurring finding #2).
CREATE OR REPLACE FUNCTION guard_person_address_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.person_id IS DISTINCT FROM OLD.person_id OR NEW.kind IS DISTINCT FROM OLD.kind
  ) THEN
    RAISE EXCEPTION 'An address cannot be moved to another person or kind' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER person_addresses_guard
BEFORE UPDATE ON person_addresses
FOR EACH ROW EXECUTE FUNCTION guard_person_address_write();

-- Save one kind of address in a single transaction. SECURITY INVOKER: every
-- statement runs under the caller's RLS.
--   p_moved = false: correct the open address in place (or create it).
--   p_moved = true : end the open address on p_today and open a new one.
--   all fields blank: end the open address (nothing new is opened).
-- Returns the open address id, or NULL when the address was cleared.
CREATE OR REPLACE FUNCTION save_person_address(
  p_person_id uuid,
  p_kind text,
  p_street_address text,
  p_street_address_2 text,
  p_city text,
  p_state text,
  p_zip_code text,
  p_country text,
  p_moved boolean,
  p_today date
)
RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_open person_addresses%ROWTYPE;
  v_id uuid;
  v_street text := nullif(btrim(p_street_address), '');
  v_street2 text := nullif(btrim(p_street_address_2), '');
  v_city text := nullif(btrim(p_city), '');
  v_state text := nullif(btrim(p_state), '');
  v_zip text := nullif(btrim(p_zip_code), '');
  v_country text := nullif(btrim(p_country), '');
  v_blank boolean;
BEGIN
  v_blank := coalesce(v_street, v_street2, v_city, v_state, v_zip, v_country) IS NULL;

  SELECT * INTO v_open FROM person_addresses
   WHERE person_id = p_person_id AND kind = p_kind AND ended_on IS NULL
   FOR UPDATE;

  IF v_blank THEN
    IF v_open.id IS NOT NULL THEN
      UPDATE person_addresses
         SET ended_on = greatest(p_today, coalesce(starts_on, p_today))
       WHERE id = v_open.id
      RETURNING id INTO v_id;
      IF v_id IS NULL THEN
        RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
      END IF;
    END IF;
    RETURN NULL;
  END IF;

  IF v_open.id IS NOT NULL AND NOT p_moved THEN
    UPDATE person_addresses
       SET street_address = v_street, street_address_2 = v_street2, city = v_city,
           state = v_state, zip_code = v_zip, country = v_country
     WHERE id = v_open.id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
    END IF;
    RETURN v_id;
  END IF;

  IF v_open.id IS NOT NULL THEN
    UPDATE person_addresses
       SET ended_on = greatest(p_today, coalesce(starts_on, p_today))
     WHERE id = v_open.id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO person_addresses
    (person_id, kind, street_address, street_address_2, city, state, zip_code, country, starts_on)
  VALUES
    (p_person_id, p_kind, v_street, v_street2, v_city, v_state, v_zip, v_country, p_today)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- Backfill: every existing address was a home/family address (none matches a
-- house), so it becomes the open MAILING address. Country-only rows are skipped.
INSERT INTO person_addresses (person_id, kind, street_address, city, state, zip_code, country)
SELECT person_id, 'mailing',
       nullif(btrim(street_address), ''), nullif(btrim(city), ''), nullif(btrim(state), ''),
       nullif(btrim(zip_code), ''), nullif(btrim(country), '')
  FROM person_sensitive_details
 WHERE coalesce(nullif(btrim(street_address), ''), nullif(btrim(city), ''),
                nullif(btrim(state), ''), nullif(btrim(zip_code), '')) IS NOT NULL;

COMMENT ON COLUMN person_sensitive_details.street_address IS 'DEPRECATED 2026-12-14: use person_addresses.';
COMMENT ON COLUMN person_sensitive_details.city IS 'DEPRECATED 2026-12-14: use person_addresses.';
COMMENT ON COLUMN person_sensitive_details.state IS 'DEPRECATED 2026-12-14: use person_addresses.';
COMMENT ON COLUMN person_sensitive_details.zip_code IS 'DEPRECATED 2026-12-14: use person_addresses.';
COMMENT ON COLUMN person_sensitive_details.country IS 'DEPRECATED 2026-12-14: use person_addresses.';
