'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { requestExcuse, withdrawExcuseRequest } from '@/actions/requirements/excuse.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import {
  canAskForExcuse,
  EXCUSE_REASON_MAX,
  excuseRequestLine,
  isUsableReason,
  type MyExcuseRequest,
} from '@/lib/utils/requirement-excuses'

const CARD = 'rounded-2xl border border-border bg-card'
const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

type Props = {
  assignmentId: string
  assignmentStatus: string
  requirementTitle: string
  /** the member's newest request on this requirement, if any */
  latest: MyExcuseRequest | undefined
}

/**
 * A member's side of an excuse: ask with a reason, see that it is waiting,
 * take it back, or read why it was declined. Shows nothing once the
 * requirement is finished.
 */
export function ExcuseRequestPanel({
  assignmentId,
  assignmentStatus,
  requirementTitle,
  latest,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const finished = assignmentStatus === 'complete' || assignmentStatus === 'waived'
  if (finished) return null

  const waiting = latest?.status === 'pending'
  const declined = latest?.status === 'declined'
  const mayAsk = canAskForExcuse(assignmentStatus, latest)

  function run(action: () => Promise<{ success: boolean; error?: string }>, onDone?: () => void) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      onDone?.()
      router.refresh()
    })
  }

  return (
    <section>
      <h2 className="text-base font-semibold tracking-tight mb-2.5">Cannot do this one?</h2>
      <div className={`${CARD} px-5 py-4`}>
        {error && !open && (
          <div role="alert" className={`${ERROR_BANNER} mb-3`}>
            {error}
          </div>
        )}

        {waiting && latest ? (
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">
                You asked to be excused
                <span className="ml-2 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-warning">
                  Waiting for an answer
                </span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap break-words">
                {latest.reason}
              </p>
              <p className="mt-2 text-[13px] text-muted-foreground">
                Until it is answered, the requirement still counts as open.
              </p>
            </div>
            <button
              type="button"
              onClick={() => run(() => withdrawExcuseRequest({ requestId: latest.id }))}
              disabled={isPending}
              className={`${PILL} ${PILL_QUIET} shrink-0 disabled:opacity-50`}
            >
              {isPending ? 'Saving…' : 'Take it back'}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              {declined && (
                <p className="mb-1 text-sm font-semibold text-foreground">
                  {excuseRequestLine(latest)}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                {declined
                  ? 'The requirement is still open. You can ask again if something has changed.'
                  : 'You can ask to be excused. An officer reads your reason and decides.'}
              </p>
            </div>
            {mayAsk && (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setReason('')
                  setOpen(true)
                }}
                className={`${PILL} ${PILL_QUIET} shrink-0`}
              >
                {declined ? 'Ask again' : 'Ask to be excused'}
              </button>
            )}
          </div>
        )}
      </div>

      {open && (
        <FormDialog
          title="Ask to be excused"
          description={`From “${requirementTitle}”. Your reason is shown to the officers who decide, and it is kept on record.`}
          onClose={() => setOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => requestExcuse({ assignmentId, reason }),
                    () => setOpen(false)
                  )
                }
                disabled={isPending || !isUsableReason(reason)}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Sending…' : 'Send request'}
              </button>
            </>
          }
        >
          {error && (
            <div role="alert" className={ERROR_BANNER}>
              {error}
            </div>
          )}
          <div>
            <label htmlFor="excuse-request-reason" className={FIELD_LABEL}>
              Why can you not do it?
            </label>
            <textarea
              id="excuse-request-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              maxLength={EXCUSE_REASON_MAX}
              required
              className={`${FIELD_INPUT} resize-none`}
              placeholder="e.g. I am away for a family event that weekend"
            />
          </div>
        </FormDialog>
      )}
    </section>
  )
}
