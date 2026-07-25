import { z } from 'zod'

export const createSigningPackageSchema = z.object({
  document_id: z.string().uuid(),
  signing_order: z.enum(['parallel', 'sequential']),
  signing_deadline: z.iso.date().nullable().optional(),
  signers: z
    .array(
      z.object({
        person_id: z.string().uuid(),
        email: z.string().email().nullable().optional(),
        name: z.string().max(255).nullable().optional(),
        role: z.string().max(255).nullable().optional(),
        sign_order: z.number().int().min(0),
        consent_text: z.string().min(1).max(5000),
      })
    )
    .min(1),
})

export const sealForSigningSchema = z.object({
  package_id: z.string().uuid(),
})

export const recordSignatureViewSchema = z.object({
  signature_id: z.string().uuid(),
})

// consent_text is deliberately absent: the statement of record is the one
// stored on the signature row at package creation — never client-supplied
// at signing time
export const signDocumentSchema = z.object({
  signature_id: z.string().uuid(),
})

export const declineDocumentSchema = z.object({
  signature_id: z.string().uuid(),
})

export const cancelPackageSchema = z.object({
  package_id: z.string().uuid(),
})
