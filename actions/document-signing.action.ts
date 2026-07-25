'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { createOrgQueryAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import {
  addSignersDal,
  cancelPackageDal,
  createPackageDal,
  declineSignatureDal,
  getNextSequentialSignerDal,
  getPackageStatusDal,
  getPackagesForDocumentDal,
  type PackageWithSignatures,
  sealPackageDal,
  signDal,
  viewSignatureDal,
} from '@/dal/document-signing'
import { getDocumentById } from '@/dal/documents'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  notifyDocumentFullySigned,
  notifyDocumentSigned,
  notifySignatureDeclined,
  notifySignatureRequested,
} from '@/lib/notifications/triggers'
import {
  cancelPackageSchema,
  createSigningPackageSchema,
  declineDocumentSchema,
  recordSignatureViewSchema,
  sealForSigningSchema,
  signDocumentSchema,
} from '@/lib/validations/document-signing'

/** Package management (create/seal/cancel) is housing-manager work; RLS
 * enforces it too — this gives a clear denial instead of a silent no-op. */
async function assertHouseManager(supabase: DbClient, groupId: string): Promise<void> {
  const { data } = await supabase.rpc('get_my_module_admin_group_ids', {
    p_module: 'house_manager',
  })
  if (!((data as string[] | null) ?? []).includes(groupId)) {
    throw new UserFacingError('Only a housing manager can do this')
  }
}

/**
 * SHA-256 of what the signer is agreeing to. Only body-based documents are
 * hashable today: there is no document-file storage pipeline yet, and
 * hashing the file *path* (as originally shipped) would let the underlying
 * object be swapped without detection.
 */
function computeDocumentHash(body: string | null): string {
  if (!body) {
    throw new UserFacingError(
      'Only documents with text content can be sealed for signing right now'
    )
  }
  return createHash('sha256').update(body, 'utf8').digest('hex')
}

// ── Queries ────────────────────────────────────────────────────────────────

export const getSigningPackageStatus = createOrgQueryAction<
  { package_id: string },
  PackageWithSignatures
>(async (supabase, _actor, _groupId, input) => {
  return getPackageStatusDal(supabase, input.package_id)
})

export const getSigningPackagesForDocument = createOrgQueryAction<
  { document_id: string },
  PackageWithSignatures[]
>(async (supabase, _actor, _groupId, input) => {
  return getPackagesForDocumentDal(supabase, input.document_id)
})

// ── Create signing package ────────────────────────────────────────────────

export const createSigningPackage = createValidatedOrgAction(
  createSigningPackageSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    const doc = await getDocumentById(supabase, input.document_id)
    if (!doc) throw new UserFacingError('Document not found')
    if (doc.group_id !== groupId)
      throw new UserFacingError('Document does not belong to this group')

    const pkgResult = await createPackageDal(supabase, {
      document_id: input.document_id,
      group_id: groupId,
      signing_order: input.signing_order,
      signing_deadline: input.signing_deadline ?? null,
      created_by: actor.personId,
    })
    if (!pkgResult.success) throw new UserFacingError(pkgResult.error)

    const signersResult = await addSignersDal(supabase, pkgResult.data, input.signers)
    if (!signersResult.success) throw new UserFacingError(signersResult.error)

    return pkgResult.data
  },
  { revalidatePaths: ['/documents'] }
)

// ── Seal for signing ──────────────────────────────────────────────────────

export const sealForSigning = createValidatedOrgAction(
  sealForSigningSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    const pkg = await getPackageStatusDal(supabase, input.package_id)
    if (!pkg) throw new UserFacingError('Signing package not found')
    if (pkg.group_id !== groupId)
      throw new UserFacingError('This package belongs to a different group')
    if (pkg.signing_status !== 'draft') {
      throw new UserFacingError('Only draft packages can be sealed')
    }
    if (pkg.signatures.length === 0) {
      throw new UserFacingError('Cannot seal a package with no signers')
    }

    const doc = await getDocumentById(supabase, pkg.document_id)
    if (!doc) throw new UserFacingError('Document not found')

    const hash = computeDocumentHash(doc.body)

    const result = await sealPackageDal(supabase, input.package_id, actor.personId, hash)
    if (!result.success) throw new UserFacingError(result.error)

    try {
      // Sequential: only the first signer hears now; parallel: everyone
      const audience =
        pkg.signing_order === 'sequential'
          ? pkg.signatures
              .filter((s) => ['requested', 'viewed'].includes(s.status))
              .sort((a, b) => a.sign_order - b.sign_order)
              .slice(0, 1)
              .map((s) => s.signer_person_id)
          : pkg.signatures.map((s) => s.signer_person_id)
      await notifySignatureRequested(supabase, groupId, pkg.document_title, audience)
    } catch {
      // Notifications are best-effort
    }
  },
  { revalidatePaths: ['/documents'] }
)

// ── Record signature view ─────────────────────────────────────────────────

export const recordSignatureView = createValidatedOrgAction(
  recordSignatureViewSchema,
  async (supabase, actor, _groupId, input) => {
    const result = await viewSignatureDal(supabase, input.signature_id, actor.personId)
    if (!result.success) throw new UserFacingError(result.error)
  }
)

// ── Sign document ─────────────────────────────────────────────────────────

export const signDocument = createValidatedOrgAction(
  signDocumentSchema,
  async (supabase, actor, groupId, input) => {
    const h = await headers()
    const ipAddress = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
    const userAgent = h.get('user-agent') ?? null

    const { data: sig } = await supabase
      .from('document_signatures')
      .select('package_id, signer_person_id')
      .eq('id', input.signature_id)
      .maybeSingle()

    if (!sig) throw new UserFacingError('Signature not found')
    // The trigger enforces this at the DB; asserted here for a clear error
    // and so a manager can never sign a resident's row through the app
    if (sig.signer_person_id !== actor.personId)
      throw new UserFacingError('Only the signer themselves can sign this')

    const pkg = await getPackageStatusDal(supabase, sig.package_id)
    if (!pkg) throw new UserFacingError('Signing package not found')
    if (pkg.group_id !== groupId)
      throw new UserFacingError('This package belongs to a different group')

    if (pkg.signing_order === 'sequential') {
      const next = await getNextSequentialSignerDal(supabase, pkg.id)
      if (next && next !== actor.personId)
        throw new UserFacingError("It's not your turn to sign yet")
    }

    const doc = await getDocumentById(supabase, pkg.document_id)
    if (!doc) throw new UserFacingError('Document not found')

    const hash = computeDocumentHash(doc.body)

    const result = await signDal(supabase, input.signature_id, actor.personId, {
      document_hash: hash,
      ip_address: ipAddress,
      user_agent: userAgent,
    })
    if (!result.success) throw new UserFacingError(result.error)

    try {
      const mySig = pkg.signatures.find((s) => s.id === input.signature_id)
      const signerName = mySig?.signer_name ?? 'A signer'
      if (result.data?.package_fully_signed) {
        await notifyDocumentFullySigned(supabase, groupId, pkg.document_title, [
          pkg.created_by,
          ...pkg.signatures.map((s) => s.signer_person_id),
        ])
      } else {
        if (pkg.created_by !== actor.personId) {
          await notifyDocumentSigned(
            supabase,
            groupId,
            pkg.document_title,
            signerName,
            pkg.created_by
          )
        }
        if (pkg.signing_order === 'sequential') {
          const next = await getNextSequentialSignerDal(supabase, pkg.id)
          if (next) {
            await notifySignatureRequested(supabase, groupId, pkg.document_title, [next])
          }
        }
      }
    } catch {
      // Notifications are best-effort
    }

    return result.data
  },
  { revalidatePaths: ['/documents'] }
)

// ── Decline document ──────────────────────────────────────────────────────

export const declineDocument = createValidatedOrgAction(
  declineDocumentSchema,
  async (supabase, actor, groupId, input) => {
    const { data: sig } = await supabase
      .from('document_signatures')
      .select('package_id, signer_person_id, signer_name')
      .eq('id', input.signature_id)
      .maybeSingle()
    if (!sig) throw new UserFacingError('Signature not found')
    if (sig.signer_person_id !== actor.personId)
      throw new UserFacingError('Only the signer themselves can decline')

    const result = await declineSignatureDal(supabase, input.signature_id, actor.personId)
    if (!result.success) throw new UserFacingError(result.error)

    try {
      const pkg = await getPackageStatusDal(supabase, sig.package_id)
      if (pkg && pkg.created_by !== actor.personId) {
        await notifySignatureDeclined(
          supabase,
          groupId,
          pkg.document_title,
          sig.signer_name ?? 'A signer',
          pkg.created_by
        )
      }
    } catch {
      // Notifications are best-effort
    }
  },
  { revalidatePaths: ['/documents'] }
)

// ── Cancel package ────────────────────────────────────────────────────────

export const cancelSigningPackage = createValidatedOrgAction(
  cancelPackageSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    const pkg = await getPackageStatusDal(supabase, input.package_id)
    if (!pkg) throw new UserFacingError('Signing package not found')
    if (pkg.group_id !== groupId)
      throw new UserFacingError('This package belongs to a different group')

    const result = await cancelPackageDal(supabase, input.package_id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/documents'] }
)
