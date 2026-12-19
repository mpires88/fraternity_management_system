import type { DbClient } from '@/dal/types'

/** A document waiting for this person's signature (housing contract, etc.). */
export type PendingSignature = {
  signatureId: string
  documentId: string
  title: string
  deadline: string | null
}

/**
 * Signatures this person still owes in this group — covers a resident's own
 * contract and an officer's countersignature alike.
 */
export async function getMyPendingSignaturesDal(
  supabase: DbClient,
  groupId: string,
  personId: string
): Promise<PendingSignature[]> {
  const { data } = await supabase
    .from('document_signatures')
    .select(
      'id, status, document_packages!inner(group_id, signing_status, signing_deadline, document_id, documents!document_packages_document_id_fkey(title))'
    )
    .eq('signer_person_id', personId)
    .in('status', ['requested', 'viewed'])
    .eq('document_packages.group_id', groupId)
    .eq('document_packages.signing_status', 'pending_signatures')

  return (data ?? []).map((row) => {
    const pkg = row.document_packages as unknown as {
      signing_deadline: string | null
      document_id: string
      documents: { title: string } | null
    }
    return {
      signatureId: row.id,
      documentId: pkg.document_id,
      title: pkg.documents?.title ?? 'Document',
      deadline: pkg.signing_deadline,
    }
  })
}

/** A member's submission waiting for an officer to verify. */
export type SubmissionToVerify = {
  assignmentId: string
  requirementId: string
  requirementTitle: string
  personName: string
}

export async function getSubmissionsToVerifyDal(
  supabase: DbClient,
  groupId: string,
  termId: string
): Promise<SubmissionToVerify[]> {
  const { data } = await supabase
    .from('requirement_assignments')
    .select(
      'id, requirement_id, requirements!inner(title, group_id, term_id), persons!requirement_assignments_person_id_fkey(full_name)'
    )
    .eq('status', 'submitted')
    .eq('requirements.group_id', groupId)
    .eq('requirements.term_id', termId)
    .order('updated_at', { ascending: true })

  return (data ?? []).map((row) => {
    const req = row.requirements as unknown as { title: string }
    const person = row.persons as unknown as { full_name: string } | null
    return {
      assignmentId: row.id,
      requirementId: row.requirement_id,
      requirementTitle: req.title,
      personName: person?.full_name ?? 'A member',
    }
  })
}

/** A receipt waiting for approval. Amount is dollars, as stored. */
export type ReceiptToReview = {
  id: string
  amount: number
  description: string
  submitterName: string
}

export async function getReceiptsToReviewDal(
  supabase: DbClient,
  groupId: string
): Promise<ReceiptToReview[]> {
  const { data } = await supabase
    .from('reimbursements')
    .select(
      'id, amount, description, submitter:persons!reimbursements_submitted_by_fkey(full_name)'
    )
    .eq('group_id', groupId)
    .eq('status', 'submitted')
    .order('created_at', { ascending: true })

  return (data ?? []).map((row) => {
    const submitter = row.submitter as unknown as { full_name: string } | null
    return {
      id: row.id,
      amount: Number(row.amount),
      description: row.description,
      submitterName: submitter?.full_name ?? 'A member',
    }
  })
}
