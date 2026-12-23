'use client'

import { Check, MessageSquarePlus, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useState, useTransition } from 'react'
import { submitFeedback } from '@/actions/feedback.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  FEEDBACK_KINDS,
  type FeedbackKind,
  feedbackProblem,
  MAX_FEEDBACK,
} from '@/lib/utils/feedback'

/**
 * The form itself: what kind of note, and the message. The page it is sent
 * from and the group are attached without asking.
 */
function FeedbackForm({
  onDone,
  formId,
  groupId,
}: {
  onDone?: () => void
  formId: string
  /** the group whose pages the sender is on; null outside a group */
  groupId: string | null
}) {
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  function send(e: React.FormEvent) {
    e.preventDefault()
    if (feedbackProblem(message)) return
    setError('')
    startTransition(async () => {
      const result = await submitFeedback({
        kind,
        message: message.trim(),
        groupId,
        pagePath: pathname,
        userAgent: navigator.userAgent.slice(0, 400),
      })
      if (!result.success) {
        setError(result.error ?? 'That did not send. Please try again.')
        return
      }
      setMessage('')
      setKind('idea')
      setSent(true)
    })
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-success/10 px-4 py-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Check size={16} className="text-success" />
            Thank you. It has been sent.
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            The people who build Chapter Portal read every note. You will not get a reply here; if
            you need help now, ask one of your chapter's officers.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setSent(false)} className={`${PILL} ${PILL_QUIET}`}>
            Send another
          </button>
          {onDone && (
            <button type="button" onClick={onDone} className={`${PILL} ${PILL_QUIET}`}>
              Close
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <form id={formId} onSubmit={send} className="space-y-4">
      <fieldset>
        <legend className={FIELD_LABEL}>What is it?</legend>
        <div className="space-y-1.5">
          {FEEDBACK_KINDS.map((k) => (
            <label
              key={k.value}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
                kind === k.value ? 'border-brand bg-brand/5' : 'border-border bg-background'
              }`}
            >
              <input
                type="radio"
                name={`${formId}-kind`}
                value={k.value}
                checked={kind === k.value}
                onChange={() => setKind(k.value)}
                className="mt-1 accent-[var(--brand)]"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">{k.label}</span>
                <span className="block text-[13px] text-muted-foreground">{k.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className={FIELD_LABEL}>Message</span>
        <textarea
          value={message}
          rows={5}
          maxLength={MAX_FEEDBACK}
          required
          placeholder={
            kind === 'bug' ? 'What did you do, and what happened instead?' : 'What is on your mind?'
          }
          onChange={(e) => setMessage(e.target.value)}
          className={`${FIELD_INPUT} h-auto`}
        />
      </label>
      <p className="text-[13px] text-muted-foreground">
        Sent with your name and the page you are on. It goes to the people who build Chapter Portal,
        not to your chapter's officers.
      </p>
      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending || feedbackProblem(message) !== null}
        className={`${PILL} ${PILL_BRAND} w-full justify-center disabled:opacity-60`}
      >
        {isPending ? 'Sending…' : 'Send feedback'}
      </button>
    </form>
  )
}

/**
 * Desktop: a narrow rail on the right edge of every page that opens into a
 * panel beside the page (the page stays usable while writing).
 */
export function FeedbackPanel({ groupId }: { groupId: string | null }) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <aside
        aria-label="Feedback"
        className="hidden w-11 shrink-0 flex-col items-center border-l border-sidebar-border bg-sidebar py-3 md:flex"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Send feedback"
          aria-label="Send feedback"
          className="flex flex-col items-center gap-2 rounded-lg px-1.5 py-2.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
        >
          <MessageSquarePlus size={18} aria-hidden="true" />
          <span className="text-[11px] font-semibold tracking-wide [writing-mode:vertical-rl]">
            Feedback
          </span>
        </button>
      </aside>
    )
  }

  return (
    <aside
      aria-label="Feedback"
      className="hidden w-[340px] shrink-0 flex-col border-l border-sidebar-border bg-card md:flex"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">Feedback</h2>
          <p className="text-[13px] text-muted-foreground">Help make Chapter Portal better.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close feedback"
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <FeedbackForm formId="feedback-panel" groupId={groupId} onDone={() => setOpen(false)} />
      </div>
    </aside>
  )
}

/**
 * The same form in a window, opened from an icon (the phone's top bar) or,
 * with `floating`, from a button in the corner of pages that have no frame
 * (the chapter and group choosers).
 */
export function FeedbackButton({
  groupId,
  floating = false,
  className = '',
}: {
  groupId: string | null
  floating?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {floating ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed right-4 bottom-4 z-30 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-md hover:bg-accent ${className}`}
        >
          <MessageSquarePlus size={17} aria-hidden="true" />
          Feedback
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Send feedback"
          className={`rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground ${className}`}
        >
          <MessageSquarePlus size={20} aria-hidden="true" />
        </button>
      )}
      {open && (
        <FormDialog
          title="Feedback"
          description="Help make Chapter Portal better."
          onClose={() => setOpen(false)}
          footer={
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`${PILL} ${PILL_QUIET}`}
            >
              Close
            </button>
          }
        >
          <FeedbackForm formId="feedback-sheet" groupId={groupId} />
        </FormDialog>
      )}
    </>
  )
}
