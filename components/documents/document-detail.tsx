'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  approveDocument,
  archiveDocument,
  submitForReview,
  updateDocument,
} from '@/actions/documents.action'
import { CommentsSection } from '@/components/comments/comments-section'
import { KIND_LABELS, STATUS_LABELS, STATUS_PILL } from '@/components/documents/documents-view'
import { SigningPanel } from '@/components/documents/signing-panel'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import type { PackageWithSignatures } from '@/dal/document-signing'
import type { CommentWithAuthor, DocumentRow } from '@/dal/documents'

type Props = {
  document: DocumentRow
  comments: CommentWithAuthor[]
  signingPackages: PackageWithSignatures[]
  isAdmin: boolean
  personId: string
}

export function DocumentDetail({
  document: doc,
  comments,
  signingPackages,
  isAdmin,
  personId,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const [editBody, setEditBody] = useState(doc.body ?? '')
  const [editTitle, setEditTitle] = useState(doc.title)

  const [error, setError] = useState<string | null>(null)

  function run(
    action: () => Promise<{ success: boolean }>,
    failure: string,
    onSuccess?: () => void
  ) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.success) onSuccess?.()
      else setError(failure)
      router.refresh()
    })
  }

  function stopEditing() {
    setEditing(false)
    setEditBody(doc.body ?? '')
    setEditTitle(doc.title)
  }

  const parentPath = pathname.replace(/\/[^/]+$/, '')
  const hasActivePackage = signingPackages.some(
    (p) => p.signing_status === 'pending_signatures' || p.signing_status === 'fully_signed'
  )
  const canEdit =
    isAdmin && (doc.status === 'draft' || doc.status === 'in_review') && !hasActivePackage
  const quiet = `${PILL} ${PILL_QUIET} disabled:opacity-50`
  const brand = `${PILL} ${PILL_BRAND} disabled:opacity-50`

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href={parentPath}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3"
        >
          <ArrowLeft size={15} />
          Documents
        </Link>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
            {editing ? (
              <input
                aria-label="Title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className={`${FIELD_INPUT} text-xl font-semibold`}
              />
            ) : (
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                {doc.title}
              </h1>
            )}
            <p className="mt-1.5 flex items-center gap-2 flex-wrap text-sm text-muted-foreground">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[doc.status] ?? STATUS_PILL.draft}`}
              >
                {STATUS_LABELS[doc.status] ?? doc.status}
              </span>
              <span>
                {KIND_LABELS[doc.kind] ?? doc.kind}
                {doc.version > 1 && ` · Version ${doc.version}`}
                {doc.approved_at &&
                  ` · Approved ${new Date(doc.approved_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {editing ? (
              <>
                <button type="button" className={quiet} onClick={stopEditing}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={brand}
                  disabled={isPending || !editTitle.trim()}
                  onClick={() =>
                    run(
                      () =>
                        updateDocument({
                          documentId: doc.id,
                          title: editTitle.trim(),
                          body: editBody.trim(),
                        }),
                      'Your changes were not saved. Try again.',
                      () => setEditing(false)
                    )
                  }
                >
                  {isPending ? 'Saving…' : 'Save changes'}
                </button>
              </>
            ) : (
              <>
                {canEdit && (
                  <button type="button" className={quiet} onClick={() => setEditing(true)}>
                    Edit
                  </button>
                )}
                {isAdmin && doc.status === 'draft' && !hasActivePackage && (
                  <button
                    type="button"
                    className={brand}
                    disabled={isPending}
                    onClick={() =>
                      run(
                        () => submitForReview({ documentId: doc.id }),
                        'The document was not sent for review. Try again.'
                      )
                    }
                  >
                    Send for review
                  </button>
                )}
                {isAdmin && doc.status === 'in_review' && (
                  <button
                    type="button"
                    className={brand}
                    disabled={isPending}
                    onClick={() =>
                      run(
                        () => approveDocument({ documentId: doc.id }),
                        'The document was not approved. Try again.'
                      )
                    }
                  >
                    Approve
                  </button>
                )}
                {isAdmin && doc.status === 'approved' && (
                  <button
                    type="button"
                    className={quiet}
                    disabled={isPending}
                    onClick={() =>
                      run(
                        () => archiveDocument({ documentId: doc.id }),
                        'The document was not archived. Try again.'
                      )
                    }
                  >
                    Archive
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
        {editing ? (
          <textarea
            aria-label="Text"
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className={`${FIELD_INPUT} min-h-[360px] leading-relaxed`}
          />
        ) : doc.body ? (
          <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
            {doc.body}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">This document has no text yet.</p>
        )}
      </div>

      {doc.file_name && (
        <p className="text-sm text-muted-foreground">Attached file: {doc.file_name}</p>
      )}

      {signingPackages.length > 0 && (
        <SigningPanel packages={signingPackages} personId={personId} isAdmin={isAdmin} />
      )}

      <CommentsSection
        resourceType="document"
        resourceId={doc.id}
        comments={comments}
        personId={personId}
        isAdmin={isAdmin}
      />
    </div>
  )
}
