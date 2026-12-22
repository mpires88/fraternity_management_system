'use client'

import { ChevronRight, FileText, PenLine, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { createDocument } from '@/actions/documents.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { DocumentRow } from '@/dal/documents'

type Props = {
  documents: DocumentRow[]
  toSign: { signatureId: string; documentId: string; title: string; deadline: string | null }[]
  isAdmin: boolean
  groupName: string
}

export const KIND_LABELS: Record<string, string> = {
  minutes: 'Minutes',
  bylaws: 'Bylaws',
  budget: 'Budget',
  other: 'Other',
}

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  archived: 'Archived',
}

export const STATUS_PILL: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  in_review: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  archived: 'bg-muted text-muted-foreground',
}

const LIST = 'rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden'
const ROW = 'flex items-center gap-3.5 px-4 py-3.5 md:px-5 hover:bg-accent/50 transition-colors'
const TILE = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl'
const HEADING = 'text-base font-semibold tracking-tight text-foreground mb-2.5'

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

export function DocumentsView({ documents, toSign, isAdmin, groupName }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [showCreate, setShowCreate] = useState(false)

  const inReview = documents.filter((d) => d.status === 'in_review')
  const drafts = documents.filter((d) => d.status === 'draft')
  const archived = documents.filter((d) => d.status === 'archived')
  const approved = documents.filter(
    (d) => d.status !== 'in_review' && d.status !== 'draft' && d.status !== 'archived'
  )

  const rows = (list: DocumentRow[]) => (
    <ul className={LIST}>
      {list.map((doc) => (
        <li key={doc.id}>
          <Link href={`${pathname}/${doc.id}`} className={ROW}>
            <span className={`${TILE} bg-muted text-muted-foreground`}>
              <FileText size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-foreground truncate">
                {doc.title}
              </span>
              <span className="block text-[13px] text-muted-foreground truncate">
                {KIND_LABELS[doc.kind] ?? doc.kind}
                {doc.version > 1 && ` · Version ${doc.version}`}
                {doc.file_name && ` · ${doc.file_name}`}
                {doc.status === 'approved' && doc.approved_at
                  ? ` · Approved ${shortDate(doc.approved_at)}`
                  : ` · Added ${shortDate(doc.created_at)}`}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[doc.status] ?? STATUS_PILL.draft}`}
            >
              {STATUS_LABELS[doc.status] ?? doc.status}
            </span>
            <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  )

  const section = (title: string, list: DocumentRow[]) =>
    list.length > 0 && (
      <section>
        <h2 className={HEADING}>
          {title} <span className="text-sm font-normal text-muted-foreground">{list.length}</span>
        </h2>
        {rows(list)}
      </section>
    )

  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Documents
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Minutes, bylaws and other records for {groupName}.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND} gap-1.5`}
            onClick={() => setShowCreate(true)}
          >
            <Plus size={15} />
            New document
          </button>
        )}
      </div>

      <div className="space-y-7">
        {toSign.length > 0 && (
          <section>
            <h2 className={HEADING}>
              Waiting for your signature{' '}
              <span className="text-sm font-normal text-muted-foreground">{toSign.length}</span>
            </h2>
            <ul className={LIST}>
              {toSign.map((item) => (
                <li key={item.signatureId}>
                  <Link
                    href={`${pathname}/${item.documentId}`}
                    className={`${ROW} flex-wrap gap-y-2.5 md:flex-nowrap`}
                  >
                    <span className={`${TILE} bg-brand/10 text-brand`}>
                      <PenLine size={18} />
                    </span>
                    <span className="min-w-0 flex-1 max-md:basis-[calc(100%-54px)]">
                      <span className="block text-[15px] font-semibold text-foreground truncate max-md:whitespace-normal">
                        {item.title}
                      </span>
                      <span className="block text-[13px] text-muted-foreground">
                        {item.deadline ? (
                          <>
                            Sign by <DeadlineText iso={item.deadline} />
                          </>
                        ) : (
                          'No deadline'
                        )}
                      </span>
                    </span>
                    <span className={`${PILL} ${PILL_BRAND} max-md:ml-[54px]`}>
                      Review and sign
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {documents.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
            <span className={`${TILE} mx-auto mb-3 bg-muted text-muted-foreground`}>
              <FileText size={20} />
            </span>
            <p className="text-[15px] font-semibold text-foreground">No documents yet</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {isAdmin
                ? 'Start one with New document. It stays a draft until you send it for review.'
                : 'When a document is shared with the group, it will show up here.'}
            </p>
          </div>
        ) : (
          <>
            {section('In review', inReview)}
            {section('Drafts', drafts)}
            {section('Approved', approved)}
            {archived.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer list-none text-sm font-semibold text-muted-foreground hover:text-foreground">
                  <span className="group-open:hidden">Show {archived.length} archived</span>
                  <span className="hidden group-open:inline">Hide archived</span>
                </summary>
                <div className="mt-2.5">{rows(archived)}</div>
              </details>
            )}
          </>
        )}
      </div>

      {showCreate && (
        <CreateDocumentDialog
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            setShowCreate(false)
            router.push(`${pathname}/${id}`)
          }}
        />
      )}
    </div>
  )
}

function CreateDocumentDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('minutes')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit() {
    if (!title.trim()) return
    setError(null)
    startTransition(async () => {
      const result = await createDocument({
        title: title.trim(),
        kind,
        body: body.trim() || undefined,
      })
      if (result.success && result.data) onCreated(result.data)
      else setError('The document was not created. Try again.')
    })
  }

  return (
    <FormDialog
      wide
      title="New document"
      description="It is saved as a draft. You can keep editing until you send it for review."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
            disabled={isPending || !title.trim()}
            onClick={handleSubmit}
          >
            {isPending ? 'Saving…' : 'Save draft'}
          </button>
        </>
      }
    >
      <label className="block">
        <span className={FIELD_LABEL}>Title</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={FIELD_INPUT}
          placeholder="e.g. Chapter meeting minutes, December 13"
        />
      </label>

      <label className="block">
        <span className={FIELD_LABEL}>Type</span>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className={FIELD_INPUT}>
          {Object.entries(KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={FIELD_LABEL}>Text (optional)</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={FIELD_INPUT}
          rows={7}
          placeholder="Write or paste the document here. You can add it later."
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}
