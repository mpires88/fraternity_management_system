'use client'

import { Layers, ShieldCheck, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  declineExcuseRequest,
  excuseAssignment,
  grantExcuseRequest,
} from '@/actions/requirements/excuse.action'
import {
  approveProgressEntry,
  bulkMarkAttendance,
  markAssignmentComplete,
  recordPayment,
  rejectProgressEntry,
  verifyAssignment,
} from '@/actions/requirements/manage-requirement.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { ChapterDayText, DeadlineText } from '@/components/ui/zoned-time'
import type { PendingExcuseRequest } from '@/dal/requirement-excuses'
import type { ProgressEntryRow, RequirementDetailRow } from '@/dal/requirements'
import { type RateSummaryRow, rateCountsLine, rateRuleLabel } from '@/lib/utils/attendance-rate'
import { todayLocal } from '@/lib/utils/dates'
import { formatCents } from '@/lib/utils/home'
import {
  type EntryConfirmation,
  entryAmountLabel,
  entryConfirmationSummary,
  splitWaitingEntries,
} from '@/lib/utils/requirement-entries'
import { EXCUSE_REASON_MAX, excusedLine, isUsableReason } from '@/lib/utils/requirement-excuses'

type Requirement = {
  id: string
  title: string
  description: string | null
  kind: string
  due_at: string | null
  occurs_at: string | null
  amount_cents: number | null
  quota_target: number | null
  quota_unit: string | null
  requires_verification: boolean
  entry_confirmation?: EntryConfirmation
  count_each_person_once?: boolean
  assign_to: string
  is_active: boolean
}

/** What the requirement pages show about the program a requirement is in. */
export type ProgramInfo = { name: string; firmness: string; earns_label: string | null }

type PendingEntry = ProgressEntryRow & {
  person_id: string
  person_name: string
  assignment_progress: number
}

type Props = {
  requirement: Requirement
  assignees: RequirementDetailRow[]
  /** People who left the audience before finishing. Shown, never counted. */
  voided?: RequirementDetailRow[]
  pendingEntries: PendingEntry[]
  /** Members who asked to be excused. Only admins and the chair are sent any. */
  excuseRequests: PendingExcuseRequest[]
  /** The program it is part of, if any. */
  program: ProgramInfo | null
  /** Names of the offices and committees that run it; empty = admins only. */
  runBy: string
  viewerPersonId: string
  /** Admins are unrestricted. Everyone else here runs it, and never acts on their own row. */
  isAdmin: boolean
  /** Admins and the chair may excuse people. */
  canExcuse: boolean
  /** The viewer's own part of this requirement. */
  myPartHref: string
  /** attendance rate: each member's count, by assignment id */
  rateSummary?: Record<string, RateSummaryRow>
  /** attendance rate: the category whose events count; null = all */
  rateCategoryName?: string | null
}

const KIND_LABELS: Record<string, string> = {
  task: 'Task',
  payment: 'Payment',
  attendance: 'Attendance',
  quota: 'Quota',
  attendance_rate: 'Attendance rate',
}

const STATUS_PILL = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0'

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: 'Not started', tone: 'bg-muted text-muted-foreground' },
  in_progress: { label: 'In progress', tone: 'bg-brand/10 text-brand' },
  submitted: { label: 'Waiting for you', tone: 'bg-warning/15 text-warning' },
  complete: { label: 'Done', tone: 'bg-success/15 text-success' },
  waived: { label: 'Excused', tone: 'bg-muted text-muted-foreground' },
}

const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const CARD = 'rounded-2xl border border-border bg-card'
const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const ROW_ACTION = `${PILL} px-3 py-1 text-xs disabled:opacity-50`

function formatDate(iso: string | null) {
  if (!iso) return ''
  // A bare date (occurred_on) is a calendar day, not an instant: parsing it as
  // UTC midnight showed the day before in US zones
  const timeZone = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? 'UTC' : undefined
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone })
}

const isClosed = (status: string) => status === 'complete' || status === 'waived'

/** What an officer sees for one requirement: everyone it was given to, and what each still owes. */
export function RequirementDetailView({
  requirement: req,
  assignees,
  voided = [],
  pendingEntries,
  excuseRequests,
  program,
  runBy,
  viewerPersonId,
  isAdmin,
  canExcuse,
  myPartHref,
  rateSummary,
  rateCategoryName,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [excuseTarget, setExcuseTarget] = useState<RequirementDetailRow | null>(null)
  const [excuseReason, setExcuseReason] = useState('')
  const [declineTarget, setDeclineTarget] = useState<PendingExcuseRequest | null>(null)
  const [declineNote, setDeclineNote] = useState('')
  const [paymentTarget, setPaymentTarget] = useState<RequirementDetailRow | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentNote, setPaymentNote] = useState('')

  const isAttendance = req.kind === 'attendance'
  const isPayment = req.kind === 'payment'
  const isQuota = req.kind === 'quota'
  const isRate = req.kind === 'attendance_rate'
  // Entries that name another member wait on that member, not on the officers.
  const waiting = splitWaitingEntries(pendingEntries)
  const entrySummary = isQuota
    ? entryConfirmationSummary(
        req.entry_confirmation ?? 'runners',
        req.count_each_person_once ?? false
      )
    : null
  const unit = req.quota_unit ?? ''

  const doneCount = assignees.filter((a) => a.status === 'complete').length
  const waivedCount = assignees.filter((a) => a.status === 'waived').length
  const openAssignees = assignees.filter((a) => !isClosed(a.status))
  // Waiting on the officers: a finished item to confirm, an entry to approve,
  // or a request to be excused.
  const askedIds = new Set(excuseRequests.map((r) => r.assignment_id))
  const entryPersonIds = new Set(waiting.forOfficers.map((e) => e.person_id))
  const waitingCount = openAssignees.filter(
    (a) => a.status === 'submitted' || askedIds.has(a.id) || entryPersonIds.has(a.person_id)
  ).length
  /** Someone who runs it handles everyone's part but their own. */
  const canActOn = (personId: string) => isAdmin || personId !== viewerPersonId
  const selectable = openAssignees.filter((a) => canActOn(a.person_id))
  const hasOwnRow = !isAdmin && assignees.some((a) => a.person_id === viewerPersonId)
  const openCount = openAssignees.length - waitingCount
  const closedCount = doneCount + waivedCount
  const percent = assignees.length > 0 ? Math.round((closedCount / assignees.length) * 100) : 0
  const allSelected = selectable.length > 0 && selected.size === selectable.length

  /** Runs an action, shows its error if it fails, and refreshes the list if it works. */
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

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    setSelected(allSelected ? new Set() : new Set(selectable.map((a) => a.id)))
  }

  function handleBulkAttendance() {
    const ids = [...selected]
    if (ids.length === 0) return
    run(
      () => bulkMarkAttendance({ assignmentIds: ids }),
      () => setSelected(new Set())
    )
  }

  function handleExcuse() {
    if (!excuseTarget || !isUsableReason(excuseReason)) return
    const assignmentId = excuseTarget.id
    run(
      () => excuseAssignment({ assignmentId, reason: excuseReason }),
      () => setExcuseTarget(null)
    )
  }

  function handleDecline() {
    if (!declineTarget) return
    const requestId = declineTarget.id
    run(
      () => declineExcuseRequest({ requestId, note: declineNote.trim() || null }),
      () => setDeclineTarget(null)
    )
  }

  const paymentCents = Math.round(Number.parseFloat(paymentAmount) * 100)
  const paymentValid = !Number.isNaN(paymentCents) && paymentCents > 0

  function handleRecordPayment() {
    if (!paymentTarget || !paymentValid) return
    const assignmentId = paymentTarget.id
    run(
      () =>
        recordPayment({
          assignmentId,
          amount: paymentCents,
          occurredOn: todayLocal(),
          note: paymentNote || null,
        }),
      () => setPaymentTarget(null)
    )
  }

  /** The line under a person's name: how far along they are, and any note. */
  function detail(a: RequirementDetailRow): string {
    const parts: string[] = []
    if (isQuota && req.quota_target) parts.push(`${a.progress} of ${req.quota_target} ${unit}`)
    if (isRate) {
      const counts = rateSummary?.[a.id]
      parts.push(counts ? rateCountsLine(counts) : `${a.progress}%`)
    }
    if (isPayment)
      parts.push(`${formatCents(a.progress)} of ${formatCents(req.amount_cents ?? 0)} paid`)
    if (a.status === 'complete' && a.completed_at) {
      parts.push(
        a.verified_by_name
          ? `Done ${formatDate(a.completed_at)}, confirmed by ${a.verified_by_name}`
          : `Done ${formatDate(a.completed_at)}`
      )
    }
    if (a.status === 'waived') parts.push(excusedLine(a.verified_by_name, a.note))
    else if (a.note) parts.push(a.note)
    return parts.join(' · ')
  }

  const stats = [
    { label: 'Done', value: doneCount, tone: 'text-success' },
    { label: 'Waiting for you', value: waitingCount, tone: 'text-warning' },
    { label: 'Still open', value: openCount, tone: 'text-foreground' },
    { label: 'Excused', value: waivedCount, tone: 'text-muted-foreground' },
  ]

  return (
    <div className="space-y-7">
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {req.title}
          </h1>
          {!req.is_active && (
            <span className={`${STATUS_PILL} bg-muted text-muted-foreground`}>Archived</span>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          {KIND_LABELS[req.kind] ?? req.kind}
          {isPayment && req.amount_cents ? ` · ${formatCents(req.amount_cents)} each` : ''}
          {isQuota && req.quota_target ? ` · ${req.quota_target} ${unit} each` : ''}
          {isRate ? ` · ${rateRuleLabel(req.quota_target, rateCategoryName ?? null)}` : ''}
          {entrySummary ? ` · ${entrySummary}` : ''}
          {req.occurs_at && (
            <>
              {' · Held '}
              <ChapterDayText iso={req.occurs_at} />
            </>
          )}
          {req.due_at && (
            <>
              {' · Due '}
              <DeadlineText iso={req.due_at} />
            </>
          )}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          {program && <ProgramTag program={program} />}
          {runBy && (
            <p className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <Users size={14} className="text-brand" />
              Run by {runBy}
            </p>
          )}
          {req.requires_verification && !isQuota && (
            <p className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <ShieldCheck size={14} className="text-brand" />
              An officer confirms each one before it counts as done
            </p>
          )}
        </div>
      </div>

      {req.description && (
        <div className={`${CARD} max-w-3xl px-5 py-4 text-sm text-foreground whitespace-pre-wrap`}>
          {req.description}
        </div>
      )}

      {error && !excuseTarget && !declineTarget && !paymentTarget && (
        <div role="alert" className={ERROR_BANNER}>
          {error}
        </div>
      )}

      {hasOwnRow && (
        <p className="rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          You run this requirement and it also applies to you. Another officer confirms your own
          part.{' '}
          <Link href={myPartHref} className="font-semibold text-brand hover:underline">
            See your own part
          </Link>
        </p>
      )}

      <div className={`${CARD} px-5 py-5 md:px-6`}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">
            {closedCount} of {assignees.length} finished
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">{percent}%</p>
        </div>
        <div className="mt-2.5 h-2 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className={`text-2xl font-semibold tracking-tight tabular-nums ${s.tone}`}>
                {s.value}
              </dd>
              <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      {excuseRequests.length > 0 && (
        <section>
          <h2 className={HEADING}>Asked to be excused</h2>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {excuseRequests.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-start gap-x-3.5 gap-y-2.5 px-4 py-3.5 md:flex-nowrap md:px-5"
              >
                <MemberAvatar fullName={request.person_name} size="md" className="shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {request.person_name}
                    <span className="ml-2 text-[13px] font-normal text-muted-foreground">
                      asked {formatDate(request.created_at)}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm text-foreground whitespace-pre-wrap break-words">
                    {request.reason}
                  </span>
                </span>
                {canActOn(request.person_id) ? (
                  <span className="flex basis-full items-center gap-2 pl-[50px] md:basis-auto md:pl-0">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null)
                        setDeclineTarget(request)
                        setDeclineNote('')
                      }}
                      disabled={isPending}
                      className={`${ROW_ACTION} ${PILL_QUIET}`}
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => run(() => grantExcuseRequest({ requestId: request.id }))}
                      disabled={isPending}
                      className={`${ROW_ACTION} ${PILL_BRAND}`}
                    >
                      Excuse
                    </button>
                  </span>
                ) : (
                  <span className="basis-full pl-[50px] text-[13px] text-muted-foreground md:basis-auto md:pl-0">
                    Yours: another officer answers it
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {waiting.forNamed.length > 0 && (
        <section>
          <h2 className={HEADING}>Waiting for the other member</h2>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {waiting.forNamed.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3 md:flex-nowrap md:px-5"
              >
                <MemberAvatar fullName={entry.person_name} size="md" className="shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    {entry.person_name}
                  </span>
                  <span className="block text-[13px] text-muted-foreground md:truncate">
                    {[
                      entryAmountLabel(entry.amount, unit, entry.with_person_name),
                      formatDate(entry.occurred_on),
                      entry.note,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {entry.with_person_name ?? 'The member named'} has not confirmed it yet
                  </span>
                </span>
                {canActOn(entry.person_id) && (
                  <span className="flex basis-full items-center gap-2 pl-[50px] md:basis-auto md:pl-0">
                    <button
                      type="button"
                      onClick={() => run(() => rejectProgressEntry({ entryId: entry.id }))}
                      disabled={isPending}
                      className={`${ROW_ACTION} ${PILL_QUIET}`}
                    >
                      Remove
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => run(() => approveProgressEntry({ entryId: entry.id }))}
                        disabled={isPending}
                        className={`${ROW_ACTION} ${PILL_QUIET}`}
                      >
                        Confirm for them
                      </button>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {waiting.forOfficers.length > 0 && (
        <section>
          <h2 className={HEADING}>Waiting for your approval</h2>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {waiting.forOfficers.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3 md:flex-nowrap md:px-5"
              >
                <MemberAvatar fullName={entry.person_name} size="md" className="shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    {entry.person_name}
                  </span>
                  <span className="block text-[13px] text-muted-foreground md:truncate">
                    {[
                      isPayment ? formatCents(entry.amount) : `${entry.amount} ${unit || 'units'}`,
                      formatDate(entry.occurred_on),
                      entry.note,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {!canActOn(entry.person_id) && (
                  <span className="basis-full pl-[50px] text-[13px] text-muted-foreground md:basis-auto md:pl-0">
                    Yours: another officer approves it
                  </span>
                )}
                <span
                  className={`flex basis-full items-center gap-2 pl-[50px] md:basis-auto md:pl-0 ${canActOn(entry.person_id) ? '' : 'hidden'}`}
                >
                  <button
                    type="button"
                    onClick={() => run(() => rejectProgressEntry({ entryId: entry.id }))}
                    disabled={isPending}
                    className={`${ROW_ACTION} ${PILL_QUIET}`}
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => run(() => approveProgressEntry({ entryId: entry.id }))}
                    disabled={isPending}
                    className={`${ROW_ACTION} ${PILL_BRAND}`}
                  >
                    Approve
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="text-base font-semibold tracking-tight">Everyone</h2>
          {isAttendance && selectable.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                className={`${ROW_ACTION} ${PILL_QUIET}`}
              >
                {allSelected ? 'Clear selection' : 'Select everyone left'}
              </button>
              <button
                type="button"
                onClick={handleBulkAttendance}
                disabled={selected.size === 0 || isPending}
                className={`${ROW_ACTION} ${PILL_BRAND}`}
              >
                {selected.size === 0 ? 'Mark present' : `Mark ${selected.size} present`}
              </button>
            </div>
          )}
        </div>

        {assignees.length === 0 ? (
          <div className={`${CARD} px-5 py-10 text-center`}>
            <p className="text-sm font-semibold text-foreground">Nobody has this yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              When this requirement is given to members, they show up here.
            </p>
          </div>
        ) : (
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {assignees.map((a) => {
              const closed = isClosed(a.status)
              const submitted = a.status === 'submitted'
              // A rate is never "not started": say where the member stands.
              const status =
                isRate && !closed
                  ? a.progress >= (req.quota_target ?? 0)
                    ? { label: 'At the mark', tone: 'bg-success/15 text-success' }
                    : {
                        label: `Below ${req.quota_target ?? 0}%`,
                        tone: 'bg-warning/15 text-warning',
                      }
                  : (STATUS[a.status] ?? { label: a.status, tone: STATUS.pending.tone })
              const sub = detail(a)
              const quotaPercent =
                isQuota && req.quota_target && req.quota_target > 0
                  ? Math.min((a.progress / req.quota_target) * 100, 100)
                  : isRate
                    ? Math.min(a.progress, 100)
                    : null
              const mayAct = canActOn(a.person_id)
              const canVerify = submitted && req.requires_verification
              const canPay = isPayment && !closed
              // A rate is counted from event attendance, never marked by hand.
              const canMarkDone = !closed && !submitted && !isPayment && !isRate

              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3 md:flex-nowrap md:px-5"
                >
                  {isAttendance && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${a.person_name}`}
                      checked={selected.has(a.id)}
                      onChange={() => toggleSelect(a.id)}
                      disabled={closed || !mayAct}
                      className="h-4 w-4 shrink-0 rounded border-input accent-brand disabled:opacity-30"
                    />
                  )}
                  <MemberAvatar
                    fullName={a.person_name}
                    size="md"
                    className={`shrink-0 ${closed ? 'opacity-60' : ''}`}
                  />
                  <span className="flex-1 min-w-0">
                    <span
                      className={`block text-sm font-semibold truncate ${closed ? 'text-muted-foreground' : 'text-foreground'}`}
                    >
                      {a.person_name}
                    </span>
                    {sub && (
                      <span className="block text-[13px] text-muted-foreground md:truncate">
                        {sub}
                      </span>
                    )}
                    {quotaPercent !== null && !closed && (
                      <span className="mt-1.5 block h-1.5 max-w-[180px] rounded-full bg-muted overflow-hidden">
                        <span
                          className="block h-full rounded-full bg-brand"
                          style={{ width: `${quotaPercent}%` }}
                        />
                      </span>
                    )}
                  </span>
                  {askedIds.has(a.id) && !closed && (
                    <span className={`${STATUS_PILL} bg-warning/15 text-warning`}>
                      Asked to be excused
                    </span>
                  )}
                  <span className={`${STATUS_PILL} ${status.tone}`}>{status.label}</span>
                  {!closed && !mayAct && (
                    <span className="basis-full pl-[50px] text-[13px] text-muted-foreground md:basis-auto md:min-w-[190px] md:pl-0 md:text-right">
                      Yours: another officer confirms it
                    </span>
                  )}
                  {!closed && mayAct && (
                    <span
                      className={`flex basis-full items-center gap-2 md:basis-auto md:pl-0 md:justify-end md:min-w-[190px] ${isAttendance ? 'pl-[80px]' : 'pl-[50px]'}`}
                    >
                      {canVerify && (
                        <button
                          type="button"
                          onClick={() => run(() => verifyAssignment({ assignmentId: a.id }))}
                          disabled={isPending}
                          className={`${ROW_ACTION} ${PILL_BRAND}`}
                        >
                          Confirm done
                        </button>
                      )}
                      {canPay && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null)
                            setPaymentTarget(a)
                            setPaymentAmount('')
                            setPaymentNote('')
                          }}
                          disabled={isPending}
                          className={`${ROW_ACTION} ${PILL_BRAND}`}
                        >
                          Record payment
                        </button>
                      )}
                      {canMarkDone && (
                        <button
                          type="button"
                          onClick={() => run(() => markAssignmentComplete({ assignmentId: a.id }))}
                          disabled={isPending}
                          className={`${ROW_ACTION} ${PILL_QUIET}`}
                        >
                          {isAttendance ? 'Mark present' : 'Mark done'}
                        </button>
                      )}
                      {canExcuse && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null)
                            setExcuseTarget(a)
                            setExcuseReason('')
                          }}
                          disabled={isPending}
                          className={`${ROW_ACTION} text-muted-foreground hover:bg-accent hover:text-foreground`}
                        >
                          Excuse
                        </button>
                      )}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {voided.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold text-foreground">No longer counts</h2>
          <p className="mt-0.5 mb-3 text-[13px] text-muted-foreground">
            This stopped applying to these people before they finished: they left, or changed
            status, office or committee. Their record is kept as it was, it is not part of the
            totals above, and nothing follows from it.
          </p>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {voided.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 md:px-5"
              >
                <MemberAvatar fullName={a.person_name} size="md" className="shrink-0" />
                <span className="min-w-0 flex-1 text-sm font-semibold text-muted-foreground">
                  {a.person_name}
                </span>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  Void
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {excuseTarget && (
        <FormDialog
          title={`Excuse ${excuseTarget.person_name}?`}
          description="They no longer have to do this one. It shows as Excused, with your name and the reason, to them and to the officers."
          onClose={() => setExcuseTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setExcuseTarget(null)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExcuse}
                disabled={isPending || !isUsableReason(excuseReason)}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Saving…' : 'Excuse'}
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
            <label htmlFor="excuse-reason" className={FIELD_LABEL}>
              Reason
            </label>
            <textarea
              id="excuse-reason"
              value={excuseReason}
              onChange={(e) => setExcuseReason(e.target.value)}
              rows={3}
              maxLength={EXCUSE_REASON_MAX}
              required
              className={`${FIELD_INPUT} resize-none`}
              placeholder="e.g. Studying abroad this term"
            />
          </div>
        </FormDialog>
      )}

      {declineTarget && (
        <FormDialog
          title={`Decline ${declineTarget.person_name}’s request?`}
          description="The requirement stays open for them. They are told it was declined and can ask again."
          onClose={() => setDeclineTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDeclineTarget(null)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDecline}
                disabled={isPending}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Saving…' : 'Decline request'}
              </button>
            </>
          }
        >
          {error && (
            <div role="alert" className={ERROR_BANNER}>
              {error}
            </div>
          )}
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-foreground whitespace-pre-wrap break-words">
            {declineTarget.reason}
          </p>
          <div>
            <label htmlFor="decline-note" className={FIELD_LABEL}>
              Note to them <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="decline-note"
              value={declineNote}
              onChange={(e) => setDeclineNote(e.target.value)}
              rows={3}
              maxLength={EXCUSE_REASON_MAX}
              className={`${FIELD_INPUT} resize-none`}
              placeholder="e.g. You can make it up at the January event"
            />
          </div>
        </FormDialog>
      )}

      {paymentTarget && (
        <FormDialog
          title="Record a payment"
          description={`From ${paymentTarget.person_name}. ${formatCents(paymentTarget.progress)} of ${formatCents(req.amount_cents ?? 0)} paid so far.`}
          onClose={() => setPaymentTarget(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRecordPayment}
                disabled={isPending || !paymentValid}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Recording…' : 'Record payment'}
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
            <label htmlFor="payment-amount" className={FIELD_LABEL}>
              Amount
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <input
                id="payment-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className={`${FIELD_INPUT} pl-7`}
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <label htmlFor="payment-note" className={FIELD_LABEL}>
              Note <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="payment-note"
              type="text"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              className={FIELD_INPUT}
              placeholder="e.g. Check #1234"
            />
          </div>
        </FormDialog>
      )}
    </div>
  )
}

/** "Part of New Member Program · Strict" — shared by the officer's and the member's page. */
export function ProgramTag({ program }: { program: ProgramInfo }) {
  return (
    <p className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
      <Layers size={14} className="text-brand" />
      Part of {program.name}
      {program.firmness === 'strict' && (
        <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold text-background">
          Strict
        </span>
      )}
    </p>
  )
}
