import { CheckCircle2, Receipt } from 'lucide-react'
import Link from 'next/link'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE, PILL_QUIET } from '@/components/home/pill-styles'
import { QuickStatusButton } from '@/components/home/quick-status-button'
import type { PendingSignature, ReceiptToReview, SubmissionToVerify } from '@/dal/home-screen'
import {
  type ChapterSummary,
  type ChecklistBuckets,
  dueLabel,
  formatCents,
  type HomeAssignment,
  rowAction,
  rowDetail,
  sumDollarsToCents,
} from '@/lib/utils/home'

// Presentational only — everything arrives as props, so these render the
// same in the app and in a preview with made-up data.

const HEADING = 'text-[10.5px] font-semibold uppercase tracking-wide mb-2 px-1'
const LIST = 'rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden'
const ROW = 'flex items-center gap-3 px-3.5 py-3'

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
  return (
    <span className="w-8 h-8 rounded-full bg-brand/10 text-brand grid place-items-center text-[11px] font-semibold shrink-0">
      {initials}
    </span>
  )
}

export function ViewSwitch({
  base,
  view,
  waitingCount,
}: {
  base: string
  view: 'mine' | 'chapter'
  waitingCount: number
}) {
  const tab = (active: boolean) =>
    `flex-1 text-center rounded-lg py-1.5 text-[13.5px] font-semibold transition-colors ${
      active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
    }`
  return (
    <div className="flex gap-1 rounded-xl bg-muted p-1 max-w-sm">
      <Link href={`${base}/dashboard`} className={tab(view === 'mine')}>
        Mine
      </Link>
      <Link href={`${base}/dashboard?view=chapter`} className={tab(view === 'chapter')}>
        Chapter
        {waitingCount > 0 && (
          <span className="ml-1.5 rounded-full bg-brand text-brand-foreground text-[11px] px-1.5 py-px tabular-nums">
            {waitingCount}
          </span>
        )}
      </Link>
    </div>
  )
}

export function ProgressCard({
  done,
  total,
  termName,
}: {
  done: number
  total: number
  termName: string | null
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-semibold text-foreground tabular-nums">
          {total > 0 ? `${done} of ${total} done` : 'Nothing assigned yet'}
        </p>
        {termName && <p className="text-xs text-muted-foreground">{termName}</p>}
      </div>
      {total > 0 && (
        <div
          className="mt-2.5 h-2 rounded-full bg-muted overflow-hidden"
          role="img"
          aria-label={`${pct}% of your requirements complete`}
        >
          <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}

function ChecklistRow({
  a,
  base,
  today,
  timeZone,
  overdue,
}: {
  a: HomeAssignment
  base: string
  today: string
  timeZone: string
  overdue?: boolean
}) {
  const action = rowAction(a)
  const due = dueLabel(a.requirement.due_at, today, timeZone)
  const href = `${base}/requirements/${a.requirement.id}`
  return (
    <li className={ROW}>
      <span
        aria-hidden="true"
        className={`w-5 h-5 rounded-full border-2 shrink-0 ${overdue ? 'border-destructive' : 'border-border'}`}
      />
      <Link href={href} className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-foreground truncate">
          {a.requirement.title}
        </span>
        <span className="block text-xs text-muted-foreground">
          {[rowDetail(a), due].filter(Boolean).join(' · ')}
        </span>
      </Link>
      {action?.type === 'status' && (
        <QuickStatusButton
          assignmentId={a.id}
          nextStatus={action.nextStatus}
          label={action.label}
          tone={overdue ? 'destructive' : 'brand'}
        />
      )}
      {action?.type === 'open' && (
        <Link href={href} className={`${PILL} ${overdue ? PILL_DESTRUCTIVE : PILL_QUIET}`}>
          {action.label}
        </Link>
      )}
    </li>
  )
}

export function MyChecklist({
  buckets,
  signatures,
  base,
  today,
  timeZone,
}: {
  buckets: ChecklistBuckets<HomeAssignment>
  signatures: PendingSignature[]
  base: string
  today: string
  timeZone: string
}) {
  const sections: { label: string; rows: HomeAssignment[]; overdue?: boolean }[] = [
    { label: 'Overdue', rows: buckets.overdue, overdue: true },
    { label: 'This week', rows: buckets.thisWeek },
    { label: 'Later', rows: buckets.later },
    { label: 'Waiting for an officer', rows: buckets.waiting },
  ]
  const nothingOpen = signatures.length === 0 && sections.every((s) => s.rows.length === 0)

  return (
    <div className="space-y-5">
      {signatures.length > 0 && (
        <section>
          <h2 className={`${HEADING} text-destructive`}>Needs your signature</h2>
          <ul className={LIST}>
            {signatures.map((s) => (
              <li key={s.signatureId} className={ROW}>
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full border-2 border-destructive shrink-0"
                />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    {s.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {dueLabel(s.deadline, today, timeZone) ?? 'Waiting for you to sign'}
                  </span>
                </span>
                <Link
                  href={`${base}/documents/${s.documentId}`}
                  className={`${PILL} ${PILL_DESTRUCTIVE}`}
                >
                  Sign
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections
        .filter((s) => s.rows.length > 0)
        .map((s) => (
          <section key={s.label}>
            <h2
              className={`${HEADING} ${s.overdue ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {s.label}
            </h2>
            <ul className={LIST}>
              {s.rows.map((a) => (
                <ChecklistRow
                  key={a.id}
                  a={a}
                  base={base}
                  today={today}
                  timeZone={timeZone}
                  overdue={s.overdue}
                />
              ))}
            </ul>
          </section>
        ))}

      {nothingOpen && (
        <div className="rounded-2xl border border-border bg-card flex items-center gap-3 px-4 py-4">
          <CheckCircle2 size={18} className="text-success shrink-0" />
          <p className="text-sm text-muted-foreground">
            {buckets.total > 0
              ? 'You’re all caught up — nothing needs action right now.'
              : 'Nothing has been assigned to you this term.'}
          </p>
        </div>
      )}
    </div>
  )
}

export function WaitingBanner({ base, count }: { base: string; count: number }) {
  if (count === 0) return null
  return (
    <Link
      href={`${base}/dashboard?view=chapter`}
      className="block rounded-2xl border border-brand bg-brand/10 px-4 py-3"
    >
      <span className="block text-sm font-semibold text-brand">
        {count} {count === 1 ? 'thing is' : 'things are'} waiting on you
      </span>
      <span className="block text-xs text-muted-foreground">
        Receipts and submissions from members — open the Chapter tab
      </span>
    </Link>
  )
}

export function ChapterOverview({
  base,
  summary,
  submissions,
  receipts,
  showReceipts,
  today,
  timeZone,
}: {
  base: string
  summary: ChapterSummary
  submissions: SubmissionToVerify[]
  receipts: ReceiptToReview[]
  showReceipts: boolean
  today: string
  timeZone: string
}) {
  const receiptCents = sumDollarsToCents(receipts.map((r) => r.amount))
  const stats = [
    {
      value: summary.percentComplete === null ? '—' : `${summary.percentComplete}%`,
      label: 'complete',
    },
    { value: String(submissions.length), label: 'to verify' },
    ...(showReceipts ? [{ value: formatCents(receiptCents), label: 'receipts pending' }] : []),
  ]
  const waiting = submissions.length + receipts.length

  return (
    <div className="space-y-5">
      <div
        className="grid rounded-2xl border border-border bg-card py-3 text-center divide-x divide-border"
        style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
      >
        {stats.map((s) => (
          <div key={s.label} className="px-2">
            <p className="text-lg font-bold tabular-nums text-foreground">{s.value}</p>
            <p className="text-[11.5px] text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className={`${HEADING} text-muted-foreground`}>Waiting on you</h2>
        {waiting === 0 ? (
          <div className="rounded-2xl border border-border bg-card flex items-center gap-3 px-4 py-4">
            <CheckCircle2 size={18} className="text-success shrink-0" />
            <p className="text-sm text-muted-foreground">Nothing is waiting for your review.</p>
          </div>
        ) : (
          <ul className={LIST}>
            {receipts.map((r) => (
              <li key={r.id} className={ROW}>
                <Avatar name={r.submitterName} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    Receipt · {formatCents(Math.round(r.amount * 100))}
                  </span>
                  <span className="block text-xs text-muted-foreground truncate">
                    {r.submitterName} · {r.description}
                  </span>
                </span>
                <Link href={`${base}/reimbursements`} className={`${PILL} ${PILL_BRAND}`}>
                  Review
                </Link>
              </li>
            ))}
            {submissions.map((s) => (
              <li key={s.assignmentId} className={ROW}>
                <Avatar name={s.personName} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    {s.requirementTitle}
                  </span>
                  <span className="block text-xs text-muted-foreground truncate">
                    {s.personName} submitted this
                  </span>
                </span>
                <Link
                  href={`${base}/requirements/${s.requirementId}`}
                  className={`${PILL} ${PILL_BRAND}`}
                >
                  Verify
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className={`${HEADING} text-muted-foreground`}>Who’s behind</h2>
        {summary.behind.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-4 text-sm text-muted-foreground">
            Everyone is caught up on every requirement.
          </div>
        ) : (
          <ul className={LIST}>
            {summary.behind.map((b) => {
              const done = b.total - b.remaining
              return (
                <li key={b.id}>
                  <Link href={`${base}/requirements/${b.id}`} className="block px-3.5 py-3">
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground truncate">
                          {b.title}
                        </span>
                        <span
                          className={`block text-xs ${b.overdue ? 'text-destructive' : 'text-muted-foreground'}`}
                        >
                          {[`${b.remaining} left`, dueLabel(b.dueAt, today, timeZone)]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                        {done} of {b.total}
                      </span>
                    </span>
                    <span className="mt-2 block h-1.5 rounded-full bg-muted overflow-hidden">
                      <span
                        className="block h-full rounded-full bg-success"
                        style={{ width: `${Math.round((done / b.total) * 100)}%` }}
                      />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export function ReceiptButton({ base }: { base: string }) {
  return (
    <Link
      href={`${base}/reimbursements`}
      className={`${PILL} bg-foreground text-background hover:bg-foreground/90 gap-1.5`}
    >
      <Receipt size={14} aria-hidden="true" />
      Receipt
    </Link>
  )
}
