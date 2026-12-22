'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  decideAgendaRequest,
  requestAgendaTime,
  withdrawAgendaRequest,
} from '@/actions/meetings.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import type { AgendaSection } from '@/lib/utils/agenda'
import {
  type AgendaRequestKind,
  type AgendaRequests,
  MAX_DECLINE_REASON,
  MAX_REQUEST_NOTE,
  MAX_REQUEST_TITLE,
  REQUEST_KINDS,
  requestKindLabel,
  requestProblem,
  suggestedSection,
  type WaitingAgendaRequest,
} from '@/lib/utils/agenda-requests'
import { formatInZone, zoneShortLabel } from '@/lib/utils/dates'

const CARD = 'rounded-2xl border border-border bg-card'
const TAG = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'
const SMALL = 'h-8 px-3 text-[13px]'
const ERROR = 'text-[13px] text-destructive'

/**
 * Requests for time on the agenda: a member asks and follows their own
 * requests; the presiding officer sees the waiting ones and answers them.
 */
export function AgendaRequestsCard({
  eventId,
  requests,
  sections,
}: {
  eventId: string
  requests: AgendaRequests
  /** the agenda's sections, for choosing where an accepted request goes */
  sections: AgendaSection[]
}) {
  const router = useRouter()
  const { chapterTimeZone: tz } = useOrg()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  const [kind, setKind] = useState<AgendaRequestKind>('topic')
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [accepting, setAccepting] = useState<WaitingAgendaRequest | null>(null)
  const [sectionId, setSectionId] = useState('')
  const [declining, setDeclining] = useState<WaitingAgendaRequest | null>(null)
  const [reason, setReason] = useState('')

  const closes = `${formatInZone(requests.closes_at, tz, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} ${zoneShortLabel(tz, new Date(requests.closes_at))}`
  const usable = sections.filter((s) => s.id && s.kind !== 'roll_call')

  function run(action: () => Promise<{ success: boolean; error?: string }>, after: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      after()
      router.refresh()
    })
  }

  function send() {
    const problem = requestProblem(title, note)
    if (problem) {
      setError(problem)
      return
    }
    run(
      () => requestAgendaTime({ eventId, kind, title, note: note.trim() || null }),
      () => {
        setAsking(false)
        setTitle('')
        setNote('')
      }
    )
  }

  if (!requests.open && !requests.can_decide && requests.mine.length === 0) return null

  return (
    <div className={`${CARD} p-5 text-sm`}>
      <h2 className="text-base font-semibold tracking-tight text-foreground">Requests for time</h2>
      <p className="text-[13px] text-muted-foreground mt-0.5">
        {requests.open
          ? `Any member can ask the presiding officer for time. Requests close ${closes}.`
          : 'Requests for this meeting are closed.'}
      </p>

      {requests.can_decide && (
        <div className="mt-4">
          {requests.waiting.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">No requests are waiting.</p>
          ) : (
            <ul className="space-y-3">
              {requests.waiting.map((r) => (
                <li key={r.id} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`${TAG} bg-muted text-muted-foreground`}>
                      {requestKindLabel(r.kind)}
                    </span>
                    <span className="text-[13px] text-muted-foreground">{r.name}</span>
                  </div>
                  <p className="mt-1.5 font-semibold text-foreground">{r.title}</p>
                  {r.note && <p className="text-[13px] text-muted-foreground">{r.note}</p>}
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setError('')
                        setSectionId(suggestedSection(r.kind, sections) ?? '')
                        setAccepting(r)
                      }}
                      className={`${PILL} ${PILL_BRAND} ${SMALL}`}
                    >
                      Add to agenda
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setError('')
                        setReason('')
                        setDeclining(r)
                      }}
                      className={`${PILL} ${PILL_QUIET} ${SMALL}`}
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {requests.mine.length > 0 && (
        <div className="mt-4">
          <p className={FIELD_LABEL}>Your requests</p>
          <ul className="mt-1.5 space-y-2.5">
            {requests.mine.map((r) => (
              <li key={r.id}>
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold text-foreground">{r.title}</span>
                    <span className="block text-[13px] text-muted-foreground">
                      {requestKindLabel(r.kind)} ·{' '}
                      {r.status === 'pending'
                        ? 'Waiting for the presiding officer'
                        : r.status === 'accepted'
                          ? 'On the agenda'
                          : `Declined: ${r.decline_reason ?? ''}`}
                    </span>
                  </span>
                  {r.status === 'pending' && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        run(
                          () => withdrawAgendaRequest({ eventId, requestId: r.id }),
                          () => {}
                        )
                      }
                      className="shrink-0 text-[13px] font-semibold text-brand hover:underline"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {requests.open && (
        <button
          type="button"
          onClick={() => {
            setError('')
            setAsking(true)
          }}
          className={`${PILL} ${PILL_QUIET} mt-4`}
        >
          Ask for time
        </button>
      )}

      {error && !asking && !accepting && !declining && (
        <p role="alert" className={`${ERROR} mt-3`}>
          {error}
        </p>
      )}

      {asking && (
        <FormDialog
          title="Ask for time on the agenda"
          description="The presiding officer decides what goes on the agenda. Only they see your request until it is accepted."
          onClose={() => setAsking(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setAsking(false)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={send}
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Sending…' : 'Send request'}
              </button>
            </>
          }
        >
          <fieldset className="space-y-2">
            <legend className={FIELD_LABEL}>What do you need the time for?</legend>
            {REQUEST_KINDS.map((k) => (
              <label
                key={k.kind}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 ${
                  kind === k.kind ? 'border-brand bg-brand/5' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="request-kind"
                  checked={kind === k.kind}
                  onChange={() => setKind(k.kind)}
                  className="mt-1 accent-[var(--brand)]"
                />
                <span>
                  <span className="block text-sm font-semibold text-foreground">{k.label}</span>
                  <span className="block text-[13px] text-muted-foreground">{k.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <label className="block">
            <span className={FIELD_LABEL}>Title</span>
            <input
              value={title}
              maxLength={MAX_REQUEST_TITLE}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="For example: Parking behind the house"
              className={FIELD_INPUT}
            />
          </label>
          <label className="block">
            <span className={FIELD_LABEL}>A line of detail (optional)</span>
            <textarea
              value={note}
              maxLength={MAX_REQUEST_NOTE}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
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

      {accepting && (
        <FormDialog
          title="Add to the agenda"
          description={`"${accepting.title}", asked for by ${accepting.name}. It is added at the end of the section you choose; you can move or reword it by editing the agenda.`}
          onClose={() => setAccepting(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setAccepting(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending || !sectionId}
                onClick={() =>
                  run(
                    () =>
                      decideAgendaRequest({
                        eventId,
                        requestId: accepting.id,
                        accept: true,
                        sectionId,
                      }),
                    () => setAccepting(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Adding…' : 'Add to agenda'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={FIELD_LABEL}>Section</span>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className={FIELD_INPUT}
            >
              {!sectionId && <option value="">Choose a section</option>}
              {usable.map((s) => (
                <option key={s.id} value={s.id ?? ''}>
                  {s.title}
                  {s.is_closed ? ' (closed)' : ''}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className={ERROR}>
              {error}
            </p>
          )}
        </FormDialog>
      )}

      {declining && (
        <FormDialog
          title="Decline this request"
          description={`"${declining.title}", asked for by ${declining.name}. They are told, with your reason.`}
          onClose={() => setDeclining(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDeclining(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending || reason.trim().length < 3}
                onClick={() =>
                  run(
                    () =>
                      decideAgendaRequest({
                        eventId,
                        requestId: declining.id,
                        accept: false,
                        reason: reason.trim(),
                      }),
                    () => setDeclining(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Saving…' : 'Decline'}
              </button>
            </>
          }
        >
          <label className="block">
            <span className={FIELD_LABEL}>Reason</span>
            <textarea
              value={reason}
              maxLength={MAX_DECLINE_REASON}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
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
