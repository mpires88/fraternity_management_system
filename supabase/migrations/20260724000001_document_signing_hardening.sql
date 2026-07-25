-- ============================================================================
-- Phase 14 review rebuild (2026-07-24): make the signing record actually
-- tamper-evident at the DB, and unblock the contracts flow.
--
-- What the review found (all bypassable via PostgREST, some via the app):
-- the signature guard only fired on already-signed rows (flip status, edit,
-- flip back); nothing stopped a signer forging their own hashes/timestamps
-- or a house manager signing another member's row; packages had no status
-- machine
-- (fully_signed → draft → edit body → fully_signed re-forged a signed
-- contract); a fully_signed package was deletable (cascading away every
-- signature); the document lock ran with invoker rights and missed
-- title/file_name; sequential order was unenforced; documents.kind had no
-- 'contract' value so packet creation failed outright; and per-resident
-- contract documents (which embed the resident's home address) were
-- readable by the whole group.
--
-- Design decision (user, 2026-07-24): per-resident packages. Each resident
-- gets their own contract document + package; contract-kind documents are
-- visible only to their signing parties and housing managers/admins.
-- ============================================================================

-- ── 1. documents.kind gains 'contract' ───────────────────────────────────────

ALTER TABLE documents DROP CONSTRAINT documents_kind_check;
ALTER TABLE documents ADD CONSTRAINT documents_kind_check
  CHECK (kind IN ('minutes', 'bylaws', 'budget', 'contract', 'other'));

-- ── 2. contract documents are private to their signing parties ───────────────

-- SECURITY DEFINER so the check sees the package/signature rows regardless
-- of the caller's own RLS visibility
CREATE OR REPLACE FUNCTION is_document_signing_party(p_document_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM document_packages dp
    JOIN document_signatures ds ON ds.package_id = dp.id
    WHERE dp.document_id = p_document_id
      AND ds.signer_person_id = (SELECT get_my_person_id())
  )
$$;

GRANT EXECUTE ON FUNCTION is_document_signing_party(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION is_document_signing_party(uuid) TO service_role;

DROP POLICY "documents_select" ON documents;
CREATE POLICY "documents_select" ON documents
  FOR SELECT USING (
    group_id IN (SELECT get_my_group_ids())
    AND (
      kind <> 'contract'
      -- A contract embeds one resident's personal data: only the parties on
      -- its signing packages, housing managers, and admins may read it
      OR group_id IN (SELECT get_my_admin_group_ids())
      OR group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
      OR is_document_signing_party(id)
    )
  );

-- House managers create contract documents without needing full admin
DROP POLICY "documents_insert" ON documents;
CREATE POLICY "documents_insert" ON documents
  FOR INSERT WITH CHECK (
    group_id IN (SELECT get_my_admin_group_ids())
    OR (
      kind = 'contract'
      AND group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
    )
  );

-- ── 3. package lifecycle: DB-enforced machine + auto-versioning ──────────────

DROP TRIGGER document_packages_no_reparent ON document_packages;
DROP FUNCTION prevent_package_reparenting();

CREATE OR REPLACE FUNCTION enforce_package_lifecycle()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_doc_group uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- The package must live in its document's own group (a manager of group
    -- B must not attach a package to group A's document)
    SELECT group_id INTO v_doc_group FROM documents WHERE id = NEW.document_id;
    IF v_doc_group IS DISTINCT FROM NEW.group_id THEN
      RAISE EXCEPTION 'A signing package must belong to its document''s group';
    END IF;
    -- Auto-version so cancel-and-reissue works instead of hitting the
    -- UNIQUE (document_id, version) constraint
    NEW.version := COALESCE(
      (SELECT max(version) + 1 FROM document_packages WHERE document_id = NEW.document_id),
      1
    );
    RETURN NEW;
  END IF;

  -- UPDATE. Service role / server jobs pass (app gate applies).
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.document_id IS DISTINCT FROM OLD.document_id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'Package identity columns are immutable';
  END IF;

  IF NEW.signing_status = OLD.signing_status THEN
    RETURN NEW;
  END IF;

  -- One-way status machine; the four end states are terminal — a canceled or
  -- completed package is reissued as a new version, never reopened
  IF OLD.signing_status = 'draft'
     AND NEW.signing_status IN ('sealed', 'pending_signatures', 'canceled') THEN
    NULL;
  ELSIF OLD.signing_status = 'sealed'
     AND NEW.signing_status IN ('pending_signatures', 'canceled') THEN
    NULL;
  ELSIF OLD.signing_status = 'pending_signatures'
     AND NEW.signing_status IN ('fully_signed', 'declined', 'expired', 'canceled') THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Invalid signing status change (% → %)',
      OLD.signing_status, NEW.signing_status;
  END IF;

  IF NEW.signing_status = 'fully_signed' THEN
    IF EXISTS (
      SELECT 1 FROM document_signatures
      WHERE package_id = NEW.id AND status <> 'signed'
    ) THEN
      RAISE EXCEPTION 'A package is fully signed only when every signature row is signed';
    END IF;
    IF NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER document_packages_lifecycle
  BEFORE INSERT OR UPDATE ON document_packages
  FOR EACH ROW EXECUTE FUNCTION enforce_package_lifecycle();

-- A signed record must not be destroyable: deletes only while draft
DROP POLICY "document_packages_delete" ON document_packages;
CREATE POLICY "document_packages_delete" ON document_packages
  FOR DELETE USING (
    group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
    AND signing_status = 'draft'
  );

-- ── 4. signature lifecycle: forgery-proof transitions ────────────────────────

DROP TRIGGER document_signatures_guard ON document_signatures;
DROP FUNCTION guard_signature_columns();

CREATE OR REPLACE FUNCTION enforce_signature_lifecycle()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pkg_status text;
  v_pkg_group  uuid;
  v_pkg_order  text;
  v_is_self    boolean;
  v_is_manager boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW; -- service role: app gate is the boundary
  END IF;

  IF NEW.package_id IS DISTINCT FROM OLD.package_id
     OR NEW.signer_person_id IS DISTINCT FROM OLD.signer_person_id
     OR NEW.sign_order IS DISTINCT FROM OLD.sign_order
     OR NEW.signer_role IS DISTINCT FROM OLD.signer_role THEN
    RAISE EXCEPTION 'Signature identity columns are immutable';
  END IF;

  -- Terminal rows are frozen entirely — no status flip can reopen them to
  -- rewrite the audit columns
  IF OLD.status IN ('signed', 'declined', 'revoked', 'expired') THEN
    RAISE EXCEPTION 'A % signature row is immutable', OLD.status;
  END IF;

  SELECT dp.signing_status, dp.group_id, dp.signing_order
    INTO v_pkg_status, v_pkg_group, v_pkg_order
  FROM document_packages dp WHERE dp.id = OLD.package_id;

  v_is_self    := OLD.signer_person_id = (SELECT get_my_person_id());
  v_is_manager := v_pkg_group IN (SELECT get_my_module_admin_group_ids('house_manager'));

  -- The request-time hash is written by the sealing manager, only before the
  -- package opens for signing; after that it is the tamper baseline
  IF NEW.document_hash_at_request IS DISTINCT FROM OLD.document_hash_at_request THEN
    IF NOT (v_is_manager AND v_pkg_status IN ('draft', 'sealed')) THEN
      RAISE EXCEPTION 'The request-time document hash is frozen once signing opens';
    END IF;
  END IF;

  IF NEW.status = OLD.status THEN
    -- Non-transition edits must not touch audit columns
    IF NEW.document_hash_at_signing IS DISTINCT FROM OLD.document_hash_at_signing
       OR NEW.ip_address IS DISTINCT FROM OLD.ip_address
       OR NEW.user_agent IS DISTINCT FROM OLD.user_agent
       OR NEW.signed_at IS DISTINCT FROM OLD.signed_at
       OR NEW.consent_text IS DISTINCT FROM OLD.consent_text THEN
      RAISE EXCEPTION 'Audit columns only change as part of the signing transition';
    END IF;
    RETURN NEW;
  END IF;

  -- Status transitions
  IF OLD.status = 'requested' AND NEW.status = 'viewed' THEN
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer can mark their signature viewed';
    END IF;
    IF NEW.viewed_at IS NULL THEN
      NEW.viewed_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status = 'signed' THEN
    -- ONLY the signer — a manager must never be able to sign someone
    -- else's row
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer themselves can sign';
    END IF;
    IF v_pkg_status <> 'pending_signatures' THEN
      RAISE EXCEPTION 'This package is not open for signing';
    END IF;
    IF OLD.document_hash_at_request IS NULL THEN
      RAISE EXCEPTION 'This package was never sealed — nothing to sign against';
    END IF;
    IF NEW.document_hash_at_signing IS NULL
       OR NEW.document_hash_at_signing <> OLD.document_hash_at_request THEN
      RAISE EXCEPTION 'Document hash mismatch — the document changed after it was sealed';
    END IF;
    IF NEW.consent_text IS DISTINCT FROM OLD.consent_text THEN
      RAISE EXCEPTION 'The consent statement of record cannot be replaced at signing';
    END IF;
    IF v_pkg_order = 'sequential' AND EXISTS (
      SELECT 1 FROM document_signatures
      WHERE package_id = OLD.package_id
        AND sign_order < OLD.sign_order
        AND status IN ('requested', 'viewed')
    ) THEN
      RAISE EXCEPTION 'It is not your turn to sign yet';
    END IF;
    NEW.signed_at := now(); -- the DB, not the client, timestamps the signature
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status = 'declined' THEN
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer can decline';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status IN ('revoked', 'expired') THEN
    IF NOT v_is_manager THEN
      RAISE EXCEPTION 'Only a housing manager can revoke or expire a signature request';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid signature status change (% → %)', OLD.status, NEW.status;
END;
$$;

CREATE TRIGGER document_signatures_lifecycle
  BEFORE UPDATE ON document_signatures
  FOR EACH ROW EXECUTE FUNCTION enforce_signature_lifecycle();

-- The signer roster freezes at seal: rows are added/removed only while draft
DROP POLICY "document_signatures_insert" ON document_signatures;
CREATE POLICY "document_signatures_insert" ON document_signatures
  FOR INSERT WITH CHECK (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
        AND signing_status = 'draft'
    )
  );

DROP POLICY "document_signatures_delete" ON document_signatures;
CREATE POLICY "document_signatures_delete" ON document_signatures
  FOR DELETE USING (
    package_id IN (
      SELECT id FROM document_packages
      WHERE group_id IN (SELECT get_my_module_admin_group_ids('house_manager'))
        AND signing_status = 'draft'
    )
  );

-- ── 5. document lock: definer rights, full content coverage ──────────────────

CREATE OR REPLACE FUNCTION lock_signed_document()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.body IS DISTINCT FROM NEW.body
      OR OLD.file_path IS DISTINCT FROM NEW.file_path
      OR OLD.file_name IS DISTINCT FROM NEW.file_name
      OR OLD.file_type IS DISTINCT FROM NEW.file_type
      OR OLD.title IS DISTINCT FROM NEW.title) THEN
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

-- ── 6. indexes ───────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_document_packages_group ON document_packages(group_id);
CREATE INDEX IF NOT EXISTS idx_document_signatures_signer
  ON document_signatures(signer_person_id);
