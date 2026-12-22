'use client'

import { Check } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { addMinutesCorrection, approveMinutes, unapproveMinutes } from '@/actions/meetings.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  approvedHereLine,
  correctionProblem,
  MAX_CORRECTION,
  type MinutesApproval,
  type MinutesCorrection,
  type MinutesRef,
  notPublishedLine,
} from '@/lib/utils/minutes-approval'

const SMALL = 'h-9 px-3.5 text-[13px]'
const ERROR = 'text-[13px] text-destructive'

type Result = { success: boolean; error?: string }

/**
 * The approval section of the note-taker's screen: the published minutes
 * of earlier meetings that are waiting, each approved as read or as
 * corrected, and those already approved at this meeting.
 */
export function ApprovalRecorder({
  eventId,
  approval,
  eventsHref,
  day,
  notPublished = [],
  ended = false,
}: {
  eventId: string
  approval: MinutesApproval
  /** earlier meetings whose minutes are still a draft */
  notPublished?: MinutesRef[]
  /** this meeting is adjourned */
  ended?: boolean
  /** the group's events address: each set of minutes is at `${eventsHref}/${id}` */
  eventsHref: string
  day: (iso: string) => string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [correcting, setCorrecting] = useState<MinutesRef | null>(null)
  const [corrections, setCorrections] = useState('')

  function run(action: () => Promise<Result>, after?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      after?.()
      router.refresh()
    })
  }

  const missing = notPublished.map((m) => (
    <p key={m.event_id} className="rounded-xl bg-warning/10 px-4 py-3 text-[13px] text-foreground">
      {notPublishedLine(m, day, ended)} This is recorded in these minutes.
    </p>
  ))

  if (approval.to_approve.length === 0 && approval.approved_here.length === 0) {
    return missing.length > 0 ? (
      missing
    ) : (
      <p className="text-[13px] text-muted-foreground">
        No published minutes of an earlier meeting are waiting for approval.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {approval.to_approve.length > 0 && (
        <p className="text-[13px] text-muted-foreground">
          Anyone present may ask for a correction. If nobody objects, the minutes are approved
          without a vote. Once approved they are locked.
        </p>
      )}
      <ul className="space-y-2.5">
        {approval.approved_here.map((m) => (
          <li key={m.event_id} className="rounded-xl bg-muted/60 px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="flex items-start gap-2 text-sm text-foreground">
                <Check size={15} className="mt-0.5 shrink-0 text-success" />
                <span className="whitespace-pre-line">{approvedHereLine(m, day)}</span>
              </p>
              <button
                type="button"
                disabled={isPending}
                onClick={() => run(() => unapproveMinutes({ eventId, minutesEventId: m.event_id }))}
                className="shrink-0 text-[13px] font-semibold text-brand hover:underline"
              >
                Undo
              </button>
            </div>
          </li>
        ))}
        {approval.to_approve.map((m) => (
          <li key={m.event_id} className="rounded-xl border border-border bg-background px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-semibold text-foreground">
                  Minutes of {day(m.starts_at)}
                </span>
                <Link
                  href={`${eventsHref}/${m.event_id}`}
                  target="_blank"
                  className="text-[13px] font-semibold text-brand hover:underline"
                >
                  Read them
                </Link>
              </span>
              <span className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => approveMinutes({ eventId, minutesEventId: m.event_id }))}
                  className={`${PILL} ${PILL_BRAND} ${SMALL} disabled:opacity-60`}
                >
                  Approved
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setError('')
                    setCorrections('')
                    setCorrecting(m)
                  }}
                  className={`${PILL} ${PILL_QUIET} ${SMALL} disabled:opacity-60`}
                >
                  Approved with corrections
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {missing}
      {error && !correcting && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}

      {correcting && (
        <FormDialog
          title={`Approve the minutes of ${day(correcting.starts_at)} as corrected`}
          description="Write the corrections the meeting agreed. The minutes themselves stay as published; the corrections are shown with them, dated."
          onClose={() => setCorrecting(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setCorrecting(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending || correctionProblem(corrections) !== null}
                onClick={() =>
                  run(
                    () =>
                      approveMinutes({
                        eventId,
                        minutesEventId: correcting.event_id,
                        corrections: corrections.trim(),
                      }),
                    () => setCorrecting(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Saving…' : 'Approve as corrected'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={FIELD_LABEL}>Corrections</span>
            <textarea
              value={corrections}
              maxLength={MAX_CORRECTION}
              rows={4}
              placeholder="For example: The balance in the Treasurer's report was $4,210, not $4,120."
              onChange={(e) => setCorrections(e.target.value)}
              className={`${FIELD_INPUT} h-auto py-2`}
            />
          </label>
          {error && (
            <p role="alert" className={ERROR}>
              {error}
            </p>
          )}
        </FormDialog>
      )}
    </div>
  )
}

/** The dated corrections at the foot of a set of minutes. */
export function CorrectionsList({
  corrections,
  day,
}: {
  corrections: MinutesCorrection[]
  day: (iso: string) => string
}) {
  if (corrections.length === 0) return null
  return (
    <section className="border-t border-border pt-4">
      <h2 className="text-base font-semibold tracking-tight text-foreground">Corrections</h2>
      <ul className="mt-2 space-y-2">
        {corrections.map((c) => (
          <li key={c.id}>
            <p className="whitespace-pre-line">{c.body}</p>
            <p className="text-[13px] text-muted-foreground">
              {c.at_approval ? 'Corrected at approval' : 'Corrected after approval'},{' '}
              {day(c.created_at)}
              {c.by_name ? `, recorded by ${c.by_name}` : ''}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** "Add a correction" for approved minutes, which can no longer be edited. */
export function AddCorrectionButton({ eventId }: { eventId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState('')
  const [error, setError] = useState('')

  function save() {
    setError('')
    startTransition(async () => {
      const result = await addMinutesCorrection({ eventId, body: body.trim() })
      if (!result.success) {
        setError(result.error ?? 'The correction could not be saved')
        return
      }
      setOpen(false)
      setBody('')
      router.refresh()
    })
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${PILL} ${PILL_QUIET}`}>
        Add a correction
      </button>
      {open && (
        <FormDialog
          title="Add a correction"
          description="These minutes are approved, so they are not edited. The correction is shown below them with today's date and your name."
          onClose={() => setOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending || correctionProblem(body) !== null}
                onClick={save}
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Saving…' : 'Add correction'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={FIELD_LABEL}>Correction</span>
            <textarea
              value={body}
              maxLength={MAX_CORRECTION}
              rows={4}
              onChange={(e) => setBody(e.target.value)}
              className={`${FIELD_INPUT} h-auto py-2`}
            />
          </label>
          {error && (
            <p role="alert" className={ERROR}>
              {error}
            </p>
          )}
        </FormDialog>
      )}
    </>
  )
}
