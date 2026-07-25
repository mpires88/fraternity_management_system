-- ============================================================================
-- Phase 14.2: Document signing schema
--
-- Two tables for platform-native document signing (no PKI, no external
-- e-sign providers). Supports multi-signer parallel or sequential workflows.
-- SHA-256 hashes detect tampering between seal and sign.
--
-- Immutability triggers prevent reparenting, protect signed columns, and
-- lock document content once a signing package is sealed.
-- ============================================================================

-- ── 1. document_packages ────────────────────────────────────────────────────

CREATE TABLE document_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id),
  group_id uuid NOT NULL REFERENCES groups(id),
  signing_status text NOT NULL DEFAULT 'draft'
    CHECK (signing_status IN (
      'draft', 'sealed', 'pending_signatures', 'fully_signed',
      'declined', 'expired', 'canceled'
    )),
  signing_order text NOT NULL DEFAULT 'parallel'
    CHECK (signing_order IN ('parallel', 'sequential')),
  signing_deadline date,
  sealed_at timestamptz,
  sealed_by uuid REFERENCES persons(id),
  completed_at timestamptz,
  version int NOT NULL DEFAULT 1,
  superseded_by uuid REFERENCES document_packages(id),
  created_by uuid NOT NULL REFERENCES persons(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version)
);

ALTER TABLE document_packages ENABLE ROW LEVEL SECURITY;

-- ── 2. document_signatures ──────────────────────────────────────────────────

CREATE TABLE document_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES document_packages(id) ON DELETE CASCADE,
  signer_person_id uuid NOT NULL REFERENCES persons(id),
  signer_email text,
  signer_name text,
  signer_role text,
  sign_order int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN (
      'requested', 'viewed', 'signed', 'declined', 'expired', 'revoked'
    )),
  document_hash_at_request text,
  document_hash_at_signing text,
  consent_text text,
  ip_address inet,
  user_agent text,
  signed_at timestamptz,
  viewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (package_id, signer_person_id)
);

ALTER TABLE document_signatures ENABLE ROW LEVEL SECURITY;

-- ── 3. Immutability triggers ────────────────────────────────────────────────

-- 3a. Prevent changing document_id after creation
CREATE OR REPLACE FUNCTION prevent_package_reparenting()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.document_id IS DISTINCT FROM NEW.document_id THEN
    RAISE EXCEPTION 'Cannot change document_id on a signing package';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER document_packages_no_reparent
  BEFORE UPDATE ON document_packages
  FOR EACH ROW EXECUTE FUNCTION prevent_package_reparenting();

-- 3b. Protect signature audit columns after signing
CREATE OR REPLACE FUNCTION guard_signature_columns()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'signed' THEN
    IF OLD.document_hash_at_request IS DISTINCT FROM NEW.document_hash_at_request
       OR OLD.document_hash_at_signing IS DISTINCT FROM NEW.document_hash_at_signing
       OR OLD.ip_address IS DISTINCT FROM NEW.ip_address
       OR OLD.user_agent IS DISTINCT FROM NEW.user_agent
       OR OLD.signed_at IS DISTINCT FROM NEW.signed_at THEN
      RAISE EXCEPTION 'Cannot modify audit columns on a signed signature';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER document_signatures_guard
  BEFORE UPDATE ON document_signatures
  FOR EACH ROW EXECUTE FUNCTION guard_signature_columns();

-- 3c. Lock document body/file when any linked package is sealed or signed
CREATE OR REPLACE FUNCTION lock_signed_document()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.body IS DISTINCT FROM NEW.body
      OR OLD.file_path IS DISTINCT FROM NEW.file_path) THEN
    IF EXISTS (
      SELECT 1 FROM document_packages
      WHERE document_id = OLD.id
        AND signing_status IN ('sealed', 'pending_signatures', 'fully_signed')
    ) THEN
      RAISE EXCEPTION 'Cannot modify document content while a signing package is active';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER documents_lock_signed
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION lock_signed_document();

-- ── 4. RLS policies ─────────────────────────────────────────────────────────

-- Packages: group members can read
CREATE POLICY "document_packages_select" ON document_packages
  FOR SELECT USING (group_id IN (SELECT get_my_group_ids()));

-- Packages: house managers can create
CREATE POLICY "document_packages_insert" ON document_packages
  FOR INSERT WITH CHECK (
    group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- Packages: house managers can update (seal, cancel, etc.)
CREATE POLICY "document_packages_update" ON document_packages
  FOR UPDATE USING (
    group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- Packages: house managers can delete (draft only, enforced in app layer)
CREATE POLICY "document_packages_delete" ON document_packages
  FOR DELETE USING (
    group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
  );

-- Signatures: group members can read (see who signed)
CREATE POLICY "document_signatures_select" ON document_signatures
  FOR SELECT USING (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_group_ids())
    )
  );

-- Signatures: house managers can create (add signers to a package)
CREATE POLICY "document_signatures_insert" ON document_signatures
  FOR INSERT WITH CHECK (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
    )
  );

-- Signatures: signers can update their own row (view/sign/decline)
-- only when the package is pending_signatures
CREATE POLICY "document_signatures_update" ON document_signatures
  FOR UPDATE USING (
    signer_person_id = get_my_person_id()
    AND package_id IN (
      SELECT id FROM document_packages
      WHERE signing_status = 'pending_signatures'
    )
  );

-- Signatures: house managers can also update (revoke, expire)
CREATE POLICY "document_signatures_admin_update" ON document_signatures
  FOR UPDATE USING (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
    )
  );

-- Signatures: house managers can delete (remove a signer from draft package)
CREATE POLICY "document_signatures_delete" ON document_signatures
  FOR DELETE USING (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
    )
  );

-- ── 5. Audit triggers ───────────────────────────────────────────────────────

CREATE TRIGGER document_packages_audit
  AFTER UPDATE OR DELETE ON document_packages
  FOR EACH ROW EXECUTE FUNCTION log_data_change();

CREATE TRIGGER document_signatures_audit
  AFTER UPDATE OR DELETE ON document_signatures
  FOR EACH ROW EXECUTE FUNCTION log_data_change();
