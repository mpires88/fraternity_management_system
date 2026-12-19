import type { DbClient, MutationResult } from '@/dal/types'

// ── Types ──────────────────────────────────────────────────────────────────

export type SigningStatus =
  | 'draft'
  | 'sealed'
  | 'pending_signatures'
  | 'fully_signed'
  | 'declined'
  | 'expired'
  | 'canceled'

export type SignatureStatus = 'requested' | 'viewed' | 'signed' | 'declined' | 'expired' | 'revoked'

export type SignatureRow = {
  id: string
  package_id: string
  signer_person_id: string
  signer_email: string | null
  signer_name: string | null
  signer_role: string | null
  sign_order: number
  status: SignatureStatus
  document_hash_at_request: string | null
  document_hash_at_signing: string | null
  consent_text: string | null
  ip_address: string | null
  user_agent: string | null
  signed_at: string | null
  viewed_at: string | null
  created_at: string
}

export type PackageWithSignatures = {
  id: string
  document_id: string
  document_title: string
  group_id: string
  signing_status: SigningStatus
  signing_order: string
  signing_deadline: string | null
  sealed_at: string | null
  sealed_by: string | null
  completed_at: string | null
  version: number
  created_by: string
  created_at: string
  signatures: SignatureRow[]
}

// ── Queries ────────────────────────────────────────────────────────────────

/** ip_address/user_agent are audit data for admins only — strip them unless
 * the caller has established the reader is an admin. */
export async function getPackageStatusDal(
  supabase: DbClient,
  packageId: string,
  includeAudit = false
): Promise<PackageWithSignatures | null> {
  const { data: pkg } = await supabase
    .from('document_packages')
    .select('*, documents!document_packages_document_id_fkey(title)')
    .eq('id', packageId)
    .maybeSingle()

  if (!pkg) return null

  const { data: sigs } = await supabase
    .from('document_signatures')
    .select('*')
    .eq('package_id', packageId)
    .order('sign_order', { ascending: true })

  const doc = pkg.documents as unknown as { title: string } | null

  return {
    id: pkg.id,
    document_id: pkg.document_id,
    document_title: doc?.title ?? 'Untitled',
    group_id: pkg.group_id,
    signing_status: pkg.signing_status as SigningStatus,
    signing_order: pkg.signing_order,
    signing_deadline: pkg.signing_deadline,
    sealed_at: pkg.sealed_at,
    sealed_by: pkg.sealed_by,
    completed_at: pkg.completed_at,
    version: pkg.version,
    created_by: pkg.created_by,
    created_at: pkg.created_at,
    signatures: (sigs ?? []).map((s) => ({
      id: s.id,
      package_id: s.package_id,
      signer_person_id: s.signer_person_id,
      signer_email: s.signer_email,
      signer_name: s.signer_name,
      signer_role: s.signer_role,
      sign_order: s.sign_order,
      status: s.status as SignatureStatus,
      document_hash_at_request: s.document_hash_at_request,
      document_hash_at_signing: s.document_hash_at_signing,
      consent_text: s.consent_text,
      ip_address: includeAudit ? (s.ip_address as string | null) : null,
      user_agent: includeAudit ? s.user_agent : null,
      signed_at: s.signed_at,
      viewed_at: s.viewed_at,
      created_at: s.created_at,
    })),
  }
}

/** ip_address/user_agent are audit data for admins only — strip them unless
 * the caller has established the reader is an admin. */
export async function getPackagesForDocumentDal(
  supabase: DbClient,
  documentId: string,
  includeAudit = false
): Promise<PackageWithSignatures[]> {
  const { data: pkgs } = await supabase
    .from('document_packages')
    .select('*, documents!document_packages_document_id_fkey(title)')
    .eq('document_id', documentId)
    .order('version', { ascending: false })

  if (!pkgs || pkgs.length === 0) return []

  const packageIds = pkgs.map((p) => p.id)

  const { data: sigs } = await supabase
    .from('document_signatures')
    .select('*')
    .in('package_id', packageIds)
    .order('sign_order', { ascending: true })

  const sigsByPackage = new Map<string, SignatureRow[]>()
  for (const s of sigs ?? []) {
    const list = sigsByPackage.get(s.package_id) ?? []
    list.push({
      id: s.id,
      package_id: s.package_id,
      signer_person_id: s.signer_person_id,
      signer_email: s.signer_email,
      signer_name: s.signer_name,
      signer_role: s.signer_role,
      sign_order: s.sign_order,
      status: s.status as SignatureStatus,
      document_hash_at_request: s.document_hash_at_request,
      document_hash_at_signing: s.document_hash_at_signing,
      consent_text: s.consent_text,
      ip_address: includeAudit ? (s.ip_address as string | null) : null,
      user_agent: includeAudit ? s.user_agent : null,
      signed_at: s.signed_at,
      viewed_at: s.viewed_at,
      created_at: s.created_at,
    })
    sigsByPackage.set(s.package_id, list)
  }

  return pkgs.map((pkg) => {
    const doc = pkg.documents as unknown as { title: string } | null
    return {
      id: pkg.id,
      document_id: pkg.document_id,
      document_title: doc?.title ?? 'Untitled',
      group_id: pkg.group_id,
      signing_status: pkg.signing_status as SigningStatus,
      signing_order: pkg.signing_order,
      signing_deadline: pkg.signing_deadline,
      sealed_at: pkg.sealed_at,
      sealed_by: pkg.sealed_by,
      completed_at: pkg.completed_at,
      version: pkg.version,
      created_by: pkg.created_by,
      created_at: pkg.created_at,
      signatures: sigsByPackage.get(pkg.id) ?? [],
    }
  })
}

// ── Mutations ──────────────────────────────────────────────────────────────

export async function createPackageDal(
  supabase: DbClient,
  input: {
    document_id: string
    group_id: string
    signing_order: string
    signing_deadline?: string | null
    created_by: string
  }
): Promise<MutationResult<string>> {
  const { data, error } = await supabase
    .from('document_packages')
    .insert({
      document_id: input.document_id,
      group_id: input.group_id,
      signing_order: input.signing_order,
      signing_deadline: input.signing_deadline ?? null,
      created_by: input.created_by,
    })
    .select('id')
    .single()

  if (error) return { success: false, error: error.message }
  return { success: true, data: data.id }
}

export async function addSignersDal(
  supabase: DbClient,
  packageId: string,
  signers: Array<{
    person_id: string
    email?: string | null
    name?: string | null
    role?: string | null
    sign_order: number
    consent_text: string
  }>
): Promise<MutationResult<void>> {
  const rows = signers.map((s) => ({
    package_id: packageId,
    signer_person_id: s.person_id,
    signer_email: s.email ?? null,
    signer_name: s.name ?? null,
    signer_role: s.role ?? null,
    sign_order: s.sign_order,
    consent_text: s.consent_text,
  }))

  const { error } = await supabase.from('document_signatures').insert(rows)
  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function sealPackageDal(
  supabase: DbClient,
  packageId: string,
  sealedBy: string,
  documentHash: string
): Promise<MutationResult<void>> {
  const now = new Date().toISOString()

  // Hash first, while the package is still draft (the DB freezes
  // document_hash_at_request once signing opens), THEN flip the status
  const { data: sigRows, error: sigErr } = await supabase
    .from('document_signatures')
    .update({ document_hash_at_request: documentHash, updated_at: now })
    .eq('package_id', packageId)
    .select('id')

  if (sigErr) return { success: false, error: sigErr.message }
  if (!sigRows?.length) return { success: false, error: 'No signers to seal, or not yours to seal' }

  const { data: pkgRows, error: pkgErr } = await supabase
    .from('document_packages')
    .update({
      signing_status: 'pending_signatures',
      sealed_at: now,
      sealed_by: sealedBy,
      updated_at: now,
    })
    .eq('id', packageId)
    .eq('signing_status', 'draft')
    .select('id')

  if (pkgErr) return { success: false, error: pkgErr.message }
  if (!pkgRows?.length)
    return { success: false, error: 'Package is no longer a draft, or not yours to seal' }
  return { success: true }
}

export async function viewSignatureDal(
  supabase: DbClient,
  signatureId: string,
  signerPersonId: string
): Promise<MutationResult<void>> {
  const { error } = await supabase
    .from('document_signatures')
    .update({
      status: 'viewed',
      viewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', signatureId)
    .eq('signer_person_id', signerPersonId)
    .eq('status', 'requested')

  // A 0-row view marker is benign (already viewed) — errors still surface
  if (error) return { success: false, error: error.message }
  return { success: true }
}

export async function signDal(
  supabase: DbClient,
  signatureId: string,
  signerPersonId: string,
  input: {
    document_hash: string
    ip_address: string | null
    user_agent: string | null
  }
): Promise<MutationResult<{ package_fully_signed: boolean }>> {
  const { data: sig } = await supabase
    .from('document_signatures')
    .select('id, package_id, signer_person_id, document_hash_at_request, status')
    .eq('id', signatureId)
    .maybeSingle()

  if (!sig) return { success: false, error: 'Signature not found' }
  // The DB trigger enforces this too; checked here for a friendly error
  if (sig.signer_person_id !== signerPersonId) {
    return { success: false, error: 'Only the signer themselves can sign this' }
  }
  if (sig.status !== 'requested' && sig.status !== 'viewed') {
    return { success: false, error: `Cannot sign: current status is ${sig.status}` }
  }
  if (!sig.document_hash_at_request) {
    return { success: false, error: 'This package was never sealed — nothing to sign against' }
  }
  if (sig.document_hash_at_request !== input.document_hash) {
    return {
      success: false,
      error: 'Document hash mismatch — the document changed after it was sealed',
    }
  }

  const now = new Date().toISOString()

  // consent_text is deliberately NOT written here: the statement of record
  // was set when the package was created and must not be replaceable at
  // signing time (the DB trigger rejects any change)
  const { data: signed, error: signErr } = await supabase
    .from('document_signatures')
    .update({
      status: 'signed',
      document_hash_at_signing: input.document_hash,
      ip_address: input.ip_address,
      user_agent: input.user_agent,
      signed_at: now,
      updated_at: now,
    })
    .eq('id', signatureId)
    .in('status', ['requested', 'viewed'])
    .select('id')

  if (signErr) return { success: false, error: signErr.message }
  if (!signed?.length) return { success: false, error: 'Signature was already resolved' }

  const { data: allSigs } = await supabase
    .from('document_signatures')
    .select('status')
    .eq('package_id', sig.package_id)

  const allSigned = (allSigs ?? []).every((s) => s.status === 'signed')

  if (allSigned) {
    await supabase
      .from('document_packages')
      .update({
        signing_status: 'fully_signed',
        completed_at: now,
        updated_at: now,
      })
      .eq('id', sig.package_id)
      .eq('signing_status', 'pending_signatures')
  }

  return { success: true, data: { package_fully_signed: allSigned } }
}

export async function declineSignatureDal(
  supabase: DbClient,
  signatureId: string,
  signerPersonId: string
): Promise<MutationResult<void>> {
  const now = new Date().toISOString()

  const { data: declined, error: decErr } = await supabase
    .from('document_signatures')
    .update({ status: 'declined', updated_at: now })
    .eq('id', signatureId)
    .eq('signer_person_id', signerPersonId)
    .in('status', ['requested', 'viewed'])
    .select('id, package_id')

  if (decErr) return { success: false, error: decErr.message }
  if (!declined?.length)
    return { success: false, error: 'Signature was already resolved, or is not yours' }

  await supabase
    .from('document_packages')
    .update({ signing_status: 'declined', updated_at: now })
    .eq('id', declined[0].package_id)
    .eq('signing_status', 'pending_signatures')

  return { success: true }
}

export async function cancelPackageDal(
  supabase: DbClient,
  packageId: string
): Promise<MutationResult<void>> {
  const now = new Date().toISOString()

  // Only unstarted or in-flight packages can be canceled — a fully_signed
  // record is permanent (the DB trigger enforces the same machine)
  const { data: pkgRows, error: pkgErr } = await supabase
    .from('document_packages')
    .update({ signing_status: 'canceled', updated_at: now })
    .eq('id', packageId)
    .in('signing_status', ['draft', 'sealed', 'pending_signatures'])
    .select('id')

  if (pkgErr) return { success: false, error: pkgErr.message }
  if (!pkgRows?.length) return { success: false, error: 'Package is already completed or canceled' }

  await supabase
    .from('document_signatures')
    .update({ status: 'revoked', updated_at: now })
    .eq('package_id', packageId)
    .in('status', ['requested', 'viewed'])

  return { success: true }
}

// ── Helpers ────────────────────────────────────────────────────────────────

export async function getPackageCreatorDal(
  supabase: DbClient,
  packageId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('document_packages')
    .select('created_by')
    .eq('id', packageId)
    .maybeSingle()
  return data?.created_by ?? null
}

export async function getNextSequentialSignerDal(
  supabase: DbClient,
  packageId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('document_signatures')
    .select('signer_person_id')
    .eq('package_id', packageId)
    .in('status', ['requested', 'viewed'])
    .order('sign_order', { ascending: true })
    .limit(1)
    .maybeSingle()

  return data?.signer_person_id ?? null
}

/** Who a signature row belongs to, for app-side signer checks. */
export async function getSignatureSignerDal(
  supabase: DbClient,
  signatureId: string
): Promise<{ package_id: string; signer_person_id: string; signer_name: string | null } | null> {
  const { data } = await supabase
    .from('document_signatures')
    .select('package_id, signer_person_id, signer_name')
    .eq('id', signatureId)
    .maybeSingle()
  return data
}
