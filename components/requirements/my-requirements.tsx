'use client'

import {
  Calendar,
  CheckCircle2,
  CircleCheck,
  DollarSign,
  Hash,
  Hourglass,
  Percent,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  getEntryPartnerOptions,
  logQuotaProgress,
  updateAssignmentStatus,
} from '@/actions/requirements/manage-requirement.action'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE, PILL_QUIET } from '@/components/home/pill-styles'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { AssignmentRow } from '@/dal/requirements'
import { todayLocal } from '@/lib/utils/dates'
import { bucketChecklist, rowAction, rowDetail } from '@/lib/utils/home'
import {
  excusedLine,
  excuseRequestLine,
  type MyExcuseRequest,
} from '@/lib/utils/requirement-excuses'
import { type ProgramRow, programProgress } from '@/lib/utils/requirement-programs'

type Props = {
  assignments: AssignmentRow[]
  /** the viewer's newest request to be excused, by assignment id */
  excuses?: Record<string, MyExcuseRequest>
  /** this term's programs, and which one each requirement is in */
  programs?: ProgramRow[]
  programIdByRequirement?: Record<string, string>
  /** today's calendar date in the chapter's time zone (YYYY-MM-DD) */
  today: string
  timeZone: string
}

export type Tone = 'overdue' | 'open' | 'waiting' | 'done'

const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const CARD = 'rounded-2xl border border-border bg-card'
const LIST = `${CARD} divide-y divide-border overflow-hidden`
const INPUT =
  'h-9 px-3 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand'

function KindIcon({ kind, tone }: { kind: string; tone: Tone }) {
  const Icon =
    tone === 'done'
      ? CircleCheck
      : tone === 'waiting'
        ? Hourglass
        : kind === 'payment'
          ? DollarSign
          : kind === 'attendance'
            ? Calendar
            : kind === 'quota'
              ? Hash
              : kind === 'attendance_rate'
                ? Percent
                : CheckCircle2
  const color =
    tone === 'overdue'
      ? 'bg-destructive/10 text-destructive'
      : tone === 'done'
        ? 'bg-success/10 text-success'
        : tone === 'open'
          ? 'bg-brand/10 text-brand'
          : 'bg-muted text-muted-foreground'
  return (
    <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${color}`}>
      <Icon size={18} aria-hidden="true" />
    </span>
  )
}

export function MyRequirements({
  assignments,
  excuses = {},
  programs = [],
  programIdByRequirement = {},
  today,
  timeZone,
}: Props) {
  const programRows = programProgress(assignments, programIdByRequirement, programs)
  const pathname = usePathname()
  const buckets = bucketChecklist(assignments, today, timeZone)
  const done = assignments.filter((a) => a.status === 'complete' || a.status === 'waived')
  const total = assignments.length
  const left = total - done.length
  const pct = total > 0 ? Math.round((done.length / total) * 100) : 0

  const sections: { label: string; tone: Tone; rows: AssignmentRow[] }[] = [
    { label: 'Overdue', tone: 'overdue', rows: buckets.overdue },
    { label: 'To do', tone: 'open', rows: [...buckets.thisWeek, ...buckets.later] },
    { label: 'Waiting for an officer', tone: 'waiting', rows: buckets.waiting },
    { label: 'Done', tone: 'done', rows: done },
  ]

  if (total === 0) {
    return (
      <div className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>
        Nothing has been assigned to you this term.
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <div className={`${CARD} px-5 py-5`}>
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-xl font-semibold tracking-tight text-foreground">
            {left === 0 ? 'All done this term' : `${left} left this term`}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {done.length} of {total} done
          </p>
        </div>
        <div
          className="mt-3 h-2.5 rounded-full bg-muted overflow-hidden"
          role="img"
          aria-label={`${pct}% of your requirements done`}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {programRows.length > 0 && (
        <section>
          <h2 className={HEADING}>Your programs</h2>
          <ul className={LIST}>
            {programRows.map(({ program, done: finished, total: all }) => (
              <li
                key={program.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-foreground">
                    {program.name}
                    {program.firmness === 'strict' && (
                      <span className="ml-2 rounded-full bg-foreground px-2 py-0.5 align-middle text-[11px] font-semibold text-background">
                        Strict
                      </span>
                    )}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {finished === all
                      ? program.earns_label
                        ? `All done · ${program.earns_label}`
                        : 'All done'
                      : program.earns_label
                        ? `Finish all ${all} for: ${program.earns_label}`
                        : `${all - finished} left`}
                  </p>
                </div>
                <div className="w-full sm:w-[180px]">
                  <p className="text-[13px] text-muted-foreground tabular-nums sm:text-right">
                    {finished} of {all} done
                  </p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${finished === all ? 'bg-success' : 'bg-brand'}`}
                      style={{ width: `${Math.round((finished / all) * 100)}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections
        .filter((s) => s.rows.length > 0)
        .map((s) => (
          <section key={s.label}>
            <h2 className={HEADING}>
              {s.label}{' '}
              <span
                className={`text-[13px] font-medium tabular-nums ${s.tone === 'overdue' ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {s.rows.length}
              </span>
            </h2>
            <ul className={LIST}>
              {s.rows.map((a) => (
                <AssignmentItem
                  key={a.id}
                  assignment={a}
                  tone={s.tone}
                  excuse={excuses[a.id]}
                  href={`${pathname}/${a.requirement.id}`}
                />
              ))}
            </ul>
          </section>
        ))}
    </div>
  )
}

export function AssignmentItem({
  assignment: a,
  tone,
  excuse,
  href,
}: {
  assignment: AssignmentRow
  tone: Tone
  /** the viewer's newest request to be excused from it; the list shows where it stands */
  excuse?: MyExcuseRequest
  /** the requirement's own page; omitted when the row is already on it */
  href?: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [logOpen, setLogOpen] = useState(false)
  const [logAmount, setLogAmount] = useState('')
  const [logNote, setLogNote] = useState('')
  const [logWith, setLogWith] = useState('')
  const [partners, setPartners] = useState<{ id: string; name: string }[] | null>(null)
  const [error, setError] = useState('')
  const req = a.requirement
  // The member names who they did it with; that person confirms the entry.
  const namesSomeone = req.entry_confirmation === 'named_member'
  const action = rowAction(a)
  const canLog = tone !== 'done' && tone !== 'waiting' && req.kind === 'quota'
  const pill = tone === 'overdue' ? PILL_DESTRUCTIVE : PILL_BRAND

  function handleStatus(nextStatus: 'complete' | 'submitted') {
    setError('')
    startTransition(async () => {
      const result = await updateAssignmentStatus({ assignmentId: a.id, status: nextStatus })
      if (!result.success) {
        setError(result.error ?? 'Could not save')
        return
      }
      router.refresh()
    })
  }

  function openLog() {
    setLogOpen(true)
    if (!namesSomeone) return
    if (!logAmount) setLogAmount('1')
    startTransition(async () => {
      const result = await getEntryPartnerOptions({ assignmentId: a.id })
      setPartners(result.success ? (result.data ?? []) : [])
    })
  }

  function handleLogProgress() {
    const amount = Number.parseFloat(logAmount)
    if (Number.isNaN(amount) || amount <= 0) {
      setError('Enter an amount above zero')
      return
    }
    if (namesSomeone && !logWith) {
      setError('Choose who you did it with')
      return
    }
    setError('')
    startTransition(async () => {
      const result = await logQuotaProgress({
        assignmentId: a.id,
        amount,
        occurredOn: todayLocal(),
        note: logNote || null,
        withPersonId: namesSomeone ? logWith : null,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save')
        return
      }
      setLogOpen(false)
      setLogAmount('')
      setLogNote('')
      setLogWith('')
      setPartners(null)
      router.refresh()
    })
  }

  const detail =
    tone === 'done'
      ? a.status === 'waived'
        ? excusedLine(a.verified_by_name, a.note)
        : 'Done'
      : req.kind === 'payment' && req.amount_cents
        ? `${rowDetail(a)} · an officer records payments`
        : rowDetail(a)

  const excuseLine = tone === 'done' ? null : excuseRequestLine(excuse)

  return (
    <li className="px-4 py-3.5 md:px-5">
      <div className="flex items-center gap-3.5">
        <KindIcon kind={req.kind} tone={tone} />
        <div className="flex-1 min-w-0">
          <p
            className={`text-[15px] font-semibold truncate ${tone === 'done' ? 'text-muted-foreground' : 'text-foreground'}`}
          >
            {href ? (
              <Link href={href} className="hover:text-brand transition-colors">
                {req.title}
              </Link>
            ) : (
              req.title
            )}
          </p>
          <p className="text-[13px] text-muted-foreground truncate">
            {detail}
            {req.due_at && tone !== 'done' && (
              <span className={tone === 'overdue' ? 'text-destructive' : undefined}>
                {' · '}
                {tone === 'overdue' ? 'Was due ' : 'Due '}
                <DeadlineText iso={req.due_at} />
              </span>
            )}
          </p>
          {excuseLine && (
            <p
              className={`text-[13px] ${excuse?.status === 'pending' ? 'text-warning' : 'text-muted-foreground'}`}
            >
              {excuseLine}
            </p>
          )}
          {canLog && req.quota_target ? (
            <div className="mt-2 h-1.5 max-w-xs bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-brand rounded-full"
                style={{ width: `${Math.min((a.progress / req.quota_target) * 100, 100)}%` }}
              />
            </div>
          ) : null}
        </div>

        {action?.type === 'status' && (
          <button
            type="button"
            onClick={() => handleStatus(action.nextStatus)}
            disabled={isPending}
            className={`${PILL} ${pill} shrink-0 disabled:opacity-60`}
          >
            {isPending ? 'Saving…' : action.label}
          </button>
        )}
        {canLog && !logOpen && (
          <button
            type="button"
            onClick={openLog}
            className={`${PILL} ${tone === 'overdue' ? PILL_DESTRUCTIVE : PILL_QUIET} shrink-0`}
          >
            Log {req.quota_unit ?? 'progress'}
          </button>
        )}
      </div>

      {logOpen && (
        <div className="mt-3 ml-[54px] flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="block text-xs text-muted-foreground mb-1 capitalize">
              {req.quota_unit ?? 'Amount'}
            </span>
            <input
              type="number"
              step="any"
              min="0.01"
              value={logAmount}
              onChange={(e) => setLogAmount(e.target.value)}
              className={`${INPUT} w-24`}
            />
          </label>
          {namesSomeone && (
            <label className="block min-w-44">
              <span className="block text-xs text-muted-foreground mb-1">With whom</span>
              <select
                value={logWith}
                onChange={(e) => setLogWith(e.target.value)}
                disabled={partners === null}
                className={`${INPUT} w-full`}
              >
                <option value="">{partners === null ? 'Loading…' : 'Choose a member'}</option>
                {(partners ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block flex-1 min-w-40 max-w-sm">
            <span className="block text-xs text-muted-foreground mb-1">Note (optional)</span>
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              className={`${INPUT} w-full`}
            />
          </label>
          <button
            type="button"
            onClick={handleLogProgress}
            disabled={isPending}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => setLogOpen(false)}
            className={`${PILL} ${PILL_QUIET}`}
          >
            Cancel
          </button>
        </div>
      )}
      {logOpen && namesSomeone && (
        <p className="mt-2 ml-[54px] text-[13px] text-muted-foreground">
          {req.count_each_person_once
            ? 'They are asked to confirm it. It counts once they do, and each person counts once.'
            : 'They are asked to confirm it. It counts once they do.'}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 ml-[54px] text-[13px] text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}
