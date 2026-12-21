'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { decideReviewCase } from '@/actions/requirements/review.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import { dateInTimeZone, formatInZone, zonedDayEndIso, zoneLongLabel } from '@/lib/utils/dates'
import {
  closedReason,
  type DecisionForm,
  decisionProblem,
  decisionSummary,
  excuseLine,
  ITEM_STATE_LABELS,
  itemProgress,
  itemState,
  overdueLabel,
  REVIEW_DECISIONS,
  REVIEW_NOTE_MAX,
  type ReviewCase,
  type ReviewList,
  splitCases,
  unfinishedCount,
} from '@/lib/utils/review'

const CARD = 'rounded-2xl border border-border bg-card'
const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const TAG = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0'
const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const DAY = { month: 'short', day: 'numeric', year: 'numeric' } as const

type StatusOption = { id: string; name: string }

type Props = {
  list: ReviewList
  statuses: StatusOption[]
  /** `${base}/requirements` */
  requirementsHref: string
}

/** The review committee's cases (Phase 20.10): who was referred, for what, and what was decided. */
export function ReviewCases({ list, statuses, requirementsHref }: Props) {
  const { chapterTimeZone: tz } = useOrg()
  const [deciding, setDeciding] = useState<ReviewCase | null>(null)
  const { open, waiting, closed } = splitCases(list.cases)
  const name = list.committee_name ?? 'Review committee'

  const card = (c: ReviewCase) => (
    <CaseCard
      key={c.id}
      c={c}
      tz={tz}
      requirementsHref={requirementsHref}
      onDecide={list.can_decide && c.status === 'open' ? () => setDeciding(c) : undefined}
    />
  )

  return (
    <div>
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
        {name}
      </h1>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Members with a requirement still unfinished{' '}
        {list.grace_days === 0
          ? 'after its due date'
          : `${list.grace_days} days after its due date`}
        .
      </p>
      {!list.can_decide && (
        <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          You can read these cases as an admin. Only members of the {name} record decisions.
        </p>
      )}

      <section className="mt-7">
        <h2 className={HEADING}>
          Waiting for a decision
          <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
            {open.length}
          </span>
        </h2>
        {open.length === 0 ? (
          <div className={`${CARD} px-5 py-8 text-center text-sm text-muted-foreground`}>
            No case is waiting for a decision.
          </div>
        ) : (
          <ul className="space-y-3">{open.map(card)}</ul>
        )}
      </section>

      {waiting.length > 0 && (
        <section className="mt-8">
          <h2 className={HEADING}>
            Given more time
            <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
              {waiting.length}
            </span>
          </h2>
          <ul className="space-y-3">{waiting.map(card)}</ul>
        </section>
      )}

      {closed.length > 0 && (
        <details className="group mt-8">
          <summary className="cursor-pointer text-sm font-semibold text-muted-foreground hover:text-foreground">
            {closed.length} closed case{closed.length !== 1 ? 's' : ''}
          </summary>
          <ul className="mt-3 space-y-3">{closed.map(card)}</ul>
        </details>
      )}

      {deciding && (
        <DecisionDialog
          c={deciding}
          statuses={statuses}
          tz={tz}
          onClose={() => setDeciding(null)}
        />
      )}
    </div>
  )
}

function CaseCard({
  c,
  tz,
  requirementsHref,
  onDecide,
}: {
  c: ReviewCase
  tz: string
  requirementsHref: string
  onDecide?: () => void
}) {
  const left = unfinishedCount(c)
  const day = (iso: string) => formatInZone(iso, tz, DAY)
  return (
    <li className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3.5 md:px-5">
        <MemberAvatar fullName={c.person_name} size="md" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-foreground">{c.person_name}</p>
          <p className="text-[13px] text-muted-foreground">
            Referred {day(c.opened_at)} · {left} unfinished
            {c.status === 'waiting' && c.waiting_until
              ? ` · has until ${day(c.waiting_until)}`
              : ''}
            {c.status === 'closed' ? ` · ${closedReason(c)}` : ''}
          </p>
        </div>
        {onDecide && (
          <button type="button" onClick={onDecide} className={`${PILL} ${PILL_BRAND} px-4 py-2`}>
            Record decision
          </button>
        )}
      </div>

      <ul className="divide-y divide-border border-t border-border">
        {c.items.map((item) => {
          const state = itemState(item)
          const open = state === 'unfinished'
          const progress = open ? itemProgress(item) : null
          const overdue = open ? overdueLabel(item.due_at) : null
          const excuse = excuseLine(item.excuse)
          return (
            <li key={item.assignment_id} className="px-4 py-2.5 md:px-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 text-sm">
                  <Link
                    href={`${requirementsHref}/${item.requirement_id}`}
                    className={`font-medium hover:underline ${open ? 'text-foreground' : 'text-muted-foreground'}`}
                  >
                    {item.title}
                  </Link>
                  {progress && <span className="text-muted-foreground"> · {progress}</span>}
                </span>
                {item.is_follow_up && (
                  <span className={`${TAG} bg-muted text-muted-foreground`}>Follow-up</span>
                )}
                {open ? (
                  overdue && (
                    <span className={`${TAG} bg-destructive/10 text-destructive`}>{overdue}</span>
                  )
                ) : (
                  <span
                    className={`${TAG} ${state === 'finished' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}
                  >
                    {ITEM_STATE_LABELS[state]}
                  </span>
                )}
              </div>
              {excuse && <p className="mt-0.5 text-[13px] text-muted-foreground">{excuse}</p>}
              {state === 'excused' && item.note && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">Reason: {item.note}</p>
              )}
            </li>
          )
        })}
      </ul>

      {c.decisions.length > 0 && (
        <div className="border-t border-border bg-muted/40 px-4 py-3 md:px-5">
          <p className="text-xs font-semibold text-muted-foreground">Decisions</p>
          <ul className="mt-1.5 space-y-1.5">
            {c.decisions.map((d) => (
              <li key={d.id} className="text-[13px]">
                <span className="font-semibold text-foreground">
                  {decisionSummary(d)}
                  {d.new_due_at ? `, due ${day(d.new_due_at)}` : ''}
                </span>
                <span className="text-muted-foreground">
                  {' · '}
                  {d.decided_by_name}, {day(d.decided_at)}
                </span>
                <span className="block text-muted-foreground">“{d.note}”</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

function DecisionDialog({
  c,
  statuses,
  tz,
  onClose,
}: {
  c: ReviewCase
  statuses: StatusOption[]
  tz: string
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<DecisionForm>({
    decision: 'new_deadline',
    note: '',
    dueDate: '',
    followUpKind: 'payment',
    followUpTitle: '',
    followUpDollars: '',
    statusId: '',
  })
  const set = <K extends keyof DecisionForm>(key: K, value: DecisionForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))
  const needsDate = form.decision === 'new_deadline' || form.decision === 'follow_up'

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = decisionProblem(form, dateInTimeZone(new Date(), tz))
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    startTransition(async () => {
      const followUp = form.decision === 'follow_up'
      const result = await decideReviewCase({
        caseId: c.id,
        decision: form.decision,
        note: form.note.trim(),
        // The date means the end of that chapter day.
        dueAt: needsDate ? zonedDayEndIso(form.dueDate, tz) : null,
        followUpKind: followUp ? form.followUpKind : null,
        followUpTitle: followUp ? form.followUpTitle.trim() : null,
        followUpAmountCents:
          followUp && form.followUpKind === 'payment'
            ? Math.round(Number(form.followUpDollars) * 100)
            : null,
        statusId: form.decision === 'status_change' ? form.statusId : null,
      })
      if (!result.success) {
        setError(result.error ?? 'The decision was not recorded. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      wide
      title={`Decision for ${c.person_name}`}
      description="The member is told what was decided and sees your note."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="review-decision-form"
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {isPending ? 'Recording…' : 'Record decision'}
          </button>
        </>
      }
    >
      <form id="review-decision-form" onSubmit={submit} className="space-y-4">
        <fieldset className="min-w-0">
          <legend className={FIELD_LABEL}>Decision</legend>
          <div className="space-y-2">
            {REVIEW_DECISIONS.map((option) => {
              const on = form.decision === option.value
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition-colors ${on ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent'}`}
                >
                  <input
                    type="radio"
                    name="review-decision"
                    checked={on}
                    onChange={() => set('decision', option.value)}
                    className="mt-1 h-4 w-4 shrink-0 accent-brand"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      {option.label}
                    </span>
                    <span className="block text-[13px] leading-snug text-muted-foreground">
                      {option.help}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {form.decision === 'follow_up' && (
          <>
            <fieldset className="min-w-0">
              <legend className={FIELD_LABEL}>Kind of follow-up</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['payment', 'A fine'],
                    ['task', 'A task'],
                  ] as const
                ).map(([value, label]) => {
                  const on = form.followUpKind === value
                  return (
                    <label
                      key={value}
                      className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${on ? 'border-brand bg-brand/5 text-foreground' : 'border-border text-muted-foreground hover:bg-accent'}`}
                    >
                      <input
                        type="radio"
                        name="review-follow-up-kind"
                        checked={on}
                        onChange={() => set('followUpKind', value)}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className={form.followUpKind === 'payment' ? '' : 'sm:col-span-2'}>
                <label htmlFor="review-follow-up-title" className={FIELD_LABEL}>
                  Title
                </label>
                <input
                  id="review-follow-up-title"
                  type="text"
                  value={form.followUpTitle}
                  onChange={(e) => set('followUpTitle', e.target.value)}
                  placeholder={
                    form.followUpKind === 'payment' ? 'Late fine' : 'Clean the chapter room'
                  }
                  maxLength={200}
                  className={FIELD_INPUT}
                />
              </div>
              {form.followUpKind === 'payment' && (
                <div>
                  <label htmlFor="review-follow-up-amount" className={FIELD_LABEL}>
                    Amount ($)
                  </label>
                  <input
                    id="review-follow-up-amount"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    value={form.followUpDollars}
                    onChange={(e) => set('followUpDollars', e.target.value)}
                    placeholder="25.00"
                    className={FIELD_INPUT}
                  />
                </div>
              )}
            </div>
          </>
        )}

        {needsDate && (
          <div>
            <label htmlFor="review-due" className={FIELD_LABEL}>
              {form.decision === 'follow_up' ? 'Follow-up due' : 'New deadline'}
            </label>
            <input
              id="review-due"
              type="date"
              value={form.dueDate}
              onChange={(e) => set('dueDate', e.target.value)}
              className={FIELD_INPUT}
            />
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              The end of that day, {zoneLongLabel(tz)}. If it is still unfinished then, the case
              comes back to the committee.
            </p>
          </div>
        )}

        {form.decision === 'status_change' && (
          <div>
            <label htmlFor="review-status" className={FIELD_LABEL}>
              New status
            </label>
            <select
              id="review-status"
              value={form.statusId}
              onChange={(e) => set('statusId', e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="">Choose a status</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              This changes {c.person_name}’s status right away and closes the case.
            </p>
          </div>
        )}

        <div>
          <label htmlFor="review-note" className={FIELD_LABEL}>
            Note
          </label>
          <textarea
            id="review-note"
            value={form.note}
            onChange={(e) => set('note', e.target.value)}
            rows={3}
            maxLength={REVIEW_NOTE_MAX}
            placeholder="Why the committee decided this"
            className={`${FIELD_INPUT} resize-none`}
          />
        </div>

        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
      </form>
    </FormDialog>
  )
}
