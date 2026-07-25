'use client'

import { ArrowLeft, Check } from 'lucide-react'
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
import { SigningPanel } from '@/components/documents/signing-panel'
import { Button } from '@/components/ui/button'
import type { PackageWithSignatures } from '@/dal/document-signing'
import type { CommentWithAuthor, DocumentRow } from '@/dal/documents'

type Props = {
  document: DocumentRow
  comments: CommentWithAuthor[]
  signingPackages: PackageWithSignatures[]
  isAdmin: boolean
  personId: string
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  in_review: 'In Review',
  approved: 'Approved',
  archived: 'Archived',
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

  function handleSave() {
    startTransition(async () => {
      await updateDocument({
        documentId: doc.id,
        title: editTitle.trim(),
        body: editBody.trim(),
      })
      setEditing(false)
      router.refresh()
    })
  }

  function handleSubmitReview() {
    startTransition(async () => {
      await submitForReview({ documentId: doc.id })
      router.refresh()
    })
  }

  function handleApprove() {
    startTransition(async () => {
      await approveDocument({ documentId: doc.id })
      router.refresh()
    })
  }

  function handleArchive() {
    startTransition(async () => {
      await archiveDocument({ documentId: doc.id })
      router.refresh()
    })
  }

  const parentPath = pathname.replace(/\/[^/]+$/, '')
  const hasActivePackage = signingPackages.some(
    (p) => p.signing_status === 'pending_signatures' || p.signing_status === 'fully_signed'
  )

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href={parentPath}>
          <Button variant="ghost" size="icon-xs">
            <ArrowLeft size={14} />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          {editing ? (
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="text-2xl font-bold bg-input border border-border rounded px-2 py-1 w-full"
            />
          ) : (
            <h1 className="text-2xl font-bold text-foreground">{doc.title}</h1>
          )}
          <p className="text-sm text-muted-foreground mt-0.5">
            {STATUS_LABELS[doc.status] ?? doc.status}
            {doc.approved_at && ` · Approved ${new Date(doc.approved_at).toLocaleDateString()}`}
          </p>
        </div>
      </div>

      {/* Action bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {isAdmin && doc.status === 'draft' && !editing && !hasActivePackage && (
          <>
            <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button size="xs" disabled={isPending} onClick={handleSubmitReview}>
              Submit for Review
            </Button>
          </>
        )}
        {isAdmin && doc.status === 'draft' && editing && (
          <>
            <Button size="xs" disabled={isPending} onClick={handleSave}>
              Save
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                setEditing(false)
                setEditBody(doc.body ?? '')
                setEditTitle(doc.title)
              }}
            >
              Cancel
            </Button>
          </>
        )}
        {isAdmin && doc.status === 'in_review' && (
          <>
            <Button size="xs" disabled={isPending} onClick={handleApprove}>
              <Check size={12} className="mr-1" />
              Approve
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                setEditing(true)
              }}
            >
              Edit & Return to Draft
            </Button>
          </>
        )}
        {isAdmin && doc.status === 'approved' && (
          <Button size="xs" variant="outline" disabled={isPending} onClick={handleArchive}>
            Archive
          </Button>
        )}
      </div>

      {/* Document body */}
      <div className="border border-border rounded-lg p-6 bg-card">
        {editing ? (
          <textarea
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="w-full min-h-[300px] bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground font-mono"
          />
        ) : doc.body ? (
          <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
            {doc.body}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm italic">No content yet.</p>
        )}
      </div>

      {doc.file_name && (
        <div className="text-sm text-muted-foreground">Attached: {doc.file_name}</div>
      )}

      {/* Signing section */}
      {signingPackages.length > 0 && (
        <SigningPanel packages={signingPackages} personId={personId} isAdmin={isAdmin} />
      )}

      {/* Comments section */}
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
