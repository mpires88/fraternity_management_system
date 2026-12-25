'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateEmailTemplate } from '@/actions/platform-admin.action'
import { Button, Input, Label, PA_INPUT, PA_PILL } from '@/components/platform-admin/pa-ui'
import {
  DEFAULT_EMAIL_TEMPLATES,
  EMAIL_PLACEHOLDERS,
  type EmailKind,
  type EmailTemplate,
  emailTemplateProblem,
  sampleEmail,
} from '@/lib/utils/site-email'

/**
 * What one kind of email says: subject and message, the words in braces
 * it can fill in, and a preview with made-up values. Closed until asked
 * for, so the switches stay easy to scan.
 */
export function EmailWordingEditor({
  kind,
  saved,
  productName,
}: {
  kind: EmailKind
  /** the edited wording, or null while the original is in use */
  saved: EmailTemplate | null
  productName: string
}) {
  const router = useRouter()
  const original = DEFAULT_EMAIL_TEMPLATES[kind]
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<EmailTemplate>(saved ?? original)
  const [edited, setEdited] = useState(saved != null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const problem = emailTemplateProblem(kind, draft)
  const preview = sampleEmail(kind, draft, productName)

  function send(template: EmailTemplate | null) {
    setError('')
    setNote('')
    startTransition(async () => {
      const result = await updateEmailTemplate({ kind, template })
      if (!result.success) {
        setError(result.error ?? 'The wording was not saved. Please try again.')
        return
      }
      setEdited(template != null)
      if (!template) setDraft(original)
      setNote(template ? 'Saved.' : 'The original wording is back.')
      router.refresh()
    })
  }

  if (!open) {
    return (
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-[13px] font-medium text-brand hover:underline"
        >
          Edit what it says
        </button>
        {edited && <span className={`${PA_PILL} bg-muted text-muted-foreground`}>Edited</span>}
      </div>
    )
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-border p-4">
      <div>
        <Label htmlFor={`wording-subject-${kind}`}>Subject</Label>
        <Input
          id={`wording-subject-${kind}`}
          value={draft.subject}
          onChange={(e) => {
            setDraft({ ...draft, subject: e.target.value })
            setNote('')
          }}
        />
      </div>
      <div>
        <Label htmlFor={`wording-body-${kind}`}>Message</Label>
        <textarea
          id={`wording-body-${kind}`}
          rows={9}
          value={draft.body}
          onChange={(e) => {
            setDraft({ ...draft, body: e.target.value })
            setNote('')
          }}
          className={`${PA_INPUT} w-full font-mono text-[13px] leading-relaxed`}
        />
        <p className="mt-1 text-[13px] text-muted-foreground">
          Leave a blank line between paragraphs. These words are filled in for each person:
        </p>
        <ul className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-0.5 text-[13px] text-muted-foreground sm:grid-cols-2">
          {EMAIL_PLACEHOLDERS[kind].map((p) => (
            <li key={p.token}>
              <code className="font-mono text-foreground">{`{${p.token}}`}</code> {p.meaning}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">How it will read</p>
        <div className="rounded-xl bg-muted px-4 py-3">
          <p className="text-sm font-semibold text-foreground">{preview.subject}</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-[13px] text-foreground">
            {preview.text}
          </p>
        </div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Shown with made-up names. Nothing is sent from here.
        </p>
      </div>

      {(problem || error) && (
        <p role="alert" className="text-[13px] text-destructive">
          {error || problem}
        </p>
      )}
      {note && (
        <p role="status" className="text-[13px] font-medium text-success">
          {note}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={isPending || problem != null} onClick={() => send(draft)}>
          {isPending ? 'Saving…' : 'Save wording'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setError('')
          }}
          className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
        >
          Close
        </button>
        {edited && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => send(null)}
            className="ml-auto rounded-full px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent disabled:opacity-60"
          >
            Use the original wording
          </button>
        )}
      </div>
    </div>
  )
}
