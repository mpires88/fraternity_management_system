import { CheckCircle2, FileText, Receipt } from 'lucide-react'
import Link from 'next/link'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE, PILL_QUIET } from '@/components/home/pill-styles'
import { QuickStatusButton } from '@/components/home/quick-status-button'
import type { PendingSignature, ReceiptToReview, SubmissionToVerify } from '@/dal/home-screen'
import { formatDay } from '@/lib/utils/dates'
import {
  type ChapterSummary,
  type ComingUpItem,
  dueLabel,
  formatCents,
  type HomeAssignment,
  rowAction,
  rowDetail,
  sumDollarsToCents,
} from '@/lib/utils/home'

// Presentational only — everything arrives as props, so these render the
// same in the app and in a preview with made-up data.

const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const CARD = 'rounded-2xl border border-border bg-card'
const LIST = `${CARD} divide-y divide-border overflow-hidden`
const ROW = 'flex items-center gap-3.5 px-4 py-3.5 md:px-5'
const ROW_TITLE = 'block text-[15px] font-semibold text-foreground truncate'
const ROW_DETAIL = 'block text-[13px] text-muted-foreground truncate'
const LINK = 'text-[13px] font-medium text-brand hover:underline'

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
    `inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
      active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
    }`
  return (
    <nav aria-label="Home view" className="inline-flex gap-1 rounded-full bg-muted p-1">
      <Link
        href={`${base}/dashboard`}
        className={tab(view === 'mine')}
        aria-current={view === 'mine' ? 'page' : undefined}
      >
        Mine
      </Link>
      <Link
        href={`${base}/dashboard?view=chapter`}
        className={tab(view === 'chapter')}
        aria-current={view === 'chapter' ? 'page' : undefined}
      >
        Chapter
        {waitingCount > 0 && (
          <span className="rounded-full bg-brand text-brand-foreground text-[11px] px-1.5 py-px tabular-nums">
            {waitingCount}
          </span>
        )}
      </Link>
    </nav>
  )
}

function AllClear({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${CARD} flex items-center gap-3 px-5 py-4`}>
      <CheckCircle2 size={18} className="text-success shrink-0" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

/** The one action a requirement offers, as a pill. Renders nothing when there is none. */
function AssignmentAction({
  a,
  base,
  overdue,
}: {
  a: HomeAssignment
  base: string
  overdue?: boolean
}) {
  const action = rowAction(a)
  if (!action) return null
  if (action.type === 'status') {
    return (
      <QuickStatusButton
        assignmentId={a.id}
        nextStatus={action.nextStatus}
        label={action.label}
        tone={overdue ? 'destructive' : 'brand'}
      />
    )
  }
  return (
    <Link
      href={`${base}/requirements/${a.requirement.id}`}
      className={`${PILL} shrink-0 ${overdue ? PILL_DESTRUCTIVE : PILL_QUIET}`}
    >
      {action.label}
    </Link>
  )
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 38
  const c = 2 * Math.PI * r
  const share = total > 0 ? done / total : 0
  return (
    <span
      className="relative grid place-items-center w-[88px] h-[88px] shrink-0"
      role="img"
      aria-label={`${done} of ${total} requirements done`}
    >
      <svg viewBox="0 0 92 92" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="46" cy="46" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
        {share > 0 && (
          <circle
            cx="46"
            cy="46"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${c * share} ${c}`}
            className="stroke-brand"
          />
        )}
      </svg>
      <span className="text-center leading-none" aria-hidden="true">
        <span className="block text-xl font-semibold tabular-nums text-foreground">
          {done}/{total}
        </span>
        <span className="block text-[11px] text-muted-foreground mt-1">done</span>
      </span>
    </span>
  )
}

const SUMMARY_CARD = `${CARD} flex items-center gap-4 px-5 py-5 min-w-0`
const SUMMARY_LABEL = 'block text-[13px] text-muted-foreground'
const SUMMARY_VALUE = 'block text-xl font-semibold tracking-tight text-foreground truncate'

/** Top row of the Mine view: progress, next deadline and (officers) the review queue. */
export function SummaryCards({
  base,
  done,
  total,
  next,
  waiting,
  today,
}: {
  base: string
  done: number
  total: number
  next: { date: string; assignment: HomeAssignment } | null
  /** null hides the card (members have no review queue) */
  waiting: { submissions: number; receipts: number } | null
  today: string
}) {
  const left = total - done
  const waitingCount = waiting ? waiting.submissions + waiting.receipts : 0
  const waitingParts = waiting
    ? [
        waiting.submissions > 0 && `${waiting.submissions} to verify`,
        waiting.receipts > 0 &&
          `${waiting.receipts} ${waiting.receipts === 1 ? 'receipt' : 'receipts'}`,
      ].filter(Boolean)
    : []
  return (
    <div className={`grid grid-cols-1 gap-4 ${waiting ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
      <div className={SUMMARY_CARD}>
        <ProgressRing done={done} total={total} />
        <span className="min-w-0">
          <span className={SUMMARY_LABEL}>Your requirements</span>
          <span className={SUMMARY_VALUE}>
            {total === 0
              ? 'Nothing assigned yet'
              : left === 0
                ? 'All done this term'
                : `${left} left this term`}
          </span>
          {total > 0 && (
            <Link href={`${base}/requirements`} className={LINK}>
              See all {total}
            </Link>
          )}
        </span>
      </div>

      <div className={SUMMARY_CARD}>
        <span className="flex-1 min-w-0">
          <span className={SUMMARY_LABEL}>Next deadline</span>
          {next ? (
            <>
              <Link
                href={`${base}/requirements/${next.assignment.requirement.id}`}
                className={`${SUMMARY_VALUE} hover:text-brand`}
              >
                {next.assignment.requirement.title}
              </Link>
              <span className="block text-[13px] text-muted-foreground truncate">
                {[
                  next.date === today
                    ? 'Today'
                    : formatDay(next.date, { weekday: 'short', month: 'short', day: 'numeric' }),
                  rowDetail(next.assignment),
                ].join(' · ')}
              </span>
            </>
          ) : (
            <>
              <span className={SUMMARY_VALUE}>Nothing coming up</span>
              <span className="block text-[13px] text-muted-foreground">
                No open requirement has a due date.
              </span>
            </>
          )}
        </span>
        {next && <AssignmentAction a={next.assignment} base={base} />}
      </div>

      {waiting && (
        <div className={SUMMARY_CARD}>
          <span
            className={`text-[44px] leading-none font-semibold tabular-nums ${waitingCount > 0 ? 'text-brand' : 'text-muted-foreground'}`}
          >
            {waitingCount}
          </span>
          <span className="flex-1 min-w-0">
            <span className={SUMMARY_LABEL}>Waiting on you</span>
            <span className="block text-[15px] font-semibold text-foreground truncate">
              {waitingCount > 0 ? waitingParts.join(', ') : 'Nothing to review'}
            </span>
          </span>
          {waitingCount > 0 && (
            <Link
              href={`${base}/dashboard?view=chapter`}
              className={`${PILL} ${PILL_BRAND} shrink-0`}
            >
              Review
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-destructive/10 text-destructive text-[11.5px] font-semibold px-2.5 py-1 shrink-0">
      {children}
    </span>
  )
}

/** Overdue requirements and documents waiting for a signature. Hidden when empty. */
export function NeedsAttention({
  overdue,
  signatures,
  base,
  today,
  timeZone,
}: {
  overdue: HomeAssignment[]
  signatures: PendingSignature[]
  base: string
  today: string
  timeZone: string
}) {
  const count = overdue.length + signatures.length
  if (count === 0) return null
  return (
    <section>
      <h2 className={HEADING}>
        Needs attention{' '}
        <span className="text-[13px] font-medium text-destructive">
          {count} {count === 1 ? 'item' : 'items'}
        </span>
      </h2>
      <ul className={LIST}>
        {overdue.map((a) => (
          <li key={a.id} className={ROW}>
            <Tag>Overdue</Tag>
            <Link href={`${base}/requirements/${a.requirement.id}`} className="flex-1 min-w-0">
              <span className={ROW_TITLE}>{a.requirement.title}</span>
              <span className={ROW_DETAIL}>
                {[rowDetail(a), dueLabel(a.requirement.due_at, today, timeZone)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </Link>
            <AssignmentAction a={a} base={base} overdue />
          </li>
        ))}
        {signatures.map((s) => (
          <li key={s.signatureId} className={ROW}>
            <Tag>Sign</Tag>
            <span className="flex-1 min-w-0">
              <span className={ROW_TITLE}>{s.title}</span>
              <span className={ROW_DETAIL}>
                {['Needs your signature', dueLabel(s.deadline, today, timeZone)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <Link
              href={`${base}/documents/${s.documentId}`}
              className={`${PILL} ${PILL_DESTRUCTIVE} shrink-0`}
            >
              Sign
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DateBlock({ date }: { date: string | null }) {
  return (
    <span className="w-[52px] h-[52px] rounded-xl bg-muted grid place-items-center shrink-0 text-center leading-none">
      {date ? (
        <span>
          <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
            {formatDay(date, { month: 'short' })}
          </span>
          <span className="block text-xl font-semibold tabular-nums text-foreground mt-0.5">
            {formatDay(date, { day: 'numeric' })}
          </span>
        </span>
      ) : (
        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          No date
        </span>
      )}
    </span>
  )
}

/** Timeline of what is still ahead: requirements and open polls, soonest first. */
export function ComingUp({
  items,
  base,
  today,
}: {
  items: ComingUpItem<HomeAssignment>[]
  base: string
  today: string
}) {
  if (items.length === 0) return null
  return (
    <section>
      <h2 className={HEADING}>Coming up</h2>
      <ul className={LIST}>
        {items.map((item) =>
          item.type === 'poll' ? (
            <li key={`poll-${item.poll.id}`} className={ROW}>
              <DateBlock date={item.date} />
              <span className="flex-1 min-w-0">
                <span className={ROW_TITLE}>Vote: {item.poll.title}</span>
                <span className={ROW_DETAIL}>
                  {item.date === null
                    ? 'Open poll'
                    : item.date === today
                      ? 'Poll closes today'
                      : `Poll closes ${formatDay(item.date, { weekday: 'long' })}`}
                </span>
              </span>
              <Link href={`${base}/polls`} className={`${PILL} ${PILL_BRAND} shrink-0`}>
                Vote
              </Link>
            </li>
          ) : (
            <li key={item.assignment.id} className={ROW}>
              <DateBlock date={item.date} />
              <Link
                href={`${base}/requirements/${item.assignment.requirement.id}`}
                className="flex-1 min-w-0"
              >
                <span className={ROW_TITLE}>{item.assignment.requirement.title}</span>
                <span className={ROW_DETAIL}>
                  {[item.date === today && 'Due today', rowDetail(item.assignment)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </Link>
              <AssignmentAction a={item.assignment} base={base} />
            </li>
          )
        )}
      </ul>
    </section>
  )
}

/** Submitted items: nothing left for the member to do. */
export function WaitingForOfficer({ rows, base }: { rows: HomeAssignment[]; base: string }) {
  if (rows.length === 0) return null
  return (
    <section>
      <h2 className={HEADING}>Waiting for an officer</h2>
      <ul className={LIST}>
        {rows.map((a) => (
          <li key={a.id}>
            <Link href={`${base}/requirements/${a.requirement.id}`} className={ROW}>
              <CheckCircle2
                size={20}
                className="text-muted-foreground shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1 min-w-0">
                <span className={ROW_TITLE}>{a.requirement.title}</span>
                <span className={ROW_DETAIL}>{rowDetail(a)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Shown when the Mine view has nothing open at all. */
export function CaughtUp({ hasAssignments }: { hasAssignments: boolean }) {
  return (
    <AllClear>
      {hasAssignments
        ? 'You’re all caught up. Nothing needs action right now.'
        : 'Nothing has been assigned to you this term.'}
    </AllClear>
  )
}

export function ChapterCard({
  base,
  title,
  counts,
  officers,
}: {
  base: string
  title: string
  counts: { active: number; candidate: number; away: number; alumni: number }
  officers: { person_id: string; person_name: string; position_title: string }[]
}) {
  const current = counts.active + counts.candidate + counts.away
  const segments = [
    { label: 'active', count: counts.active, color: 'bg-brand' },
    { label: 'candidates', count: counts.candidate, color: 'bg-warning' },
    { label: 'away', count: counts.away, color: 'bg-muted-foreground' },
  ]
  const shown = officers.slice(0, 5)
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={HEADING}>{title}</h2>
        <Link href={`${base}/members`} className={LINK}>
          Roster
        </Link>
      </div>
      <div className={`${CARD} px-5 py-5`}>
        <p className="flex items-baseline gap-2.5">
          <span className="text-[32px] leading-none font-semibold tabular-nums text-foreground">
            {current}
          </span>
          <span className="text-sm text-muted-foreground">current members</span>
        </p>
        {current > 0 && (
          <div
            className="flex gap-0.5 h-2.5 rounded-full overflow-hidden mt-4"
            role="img"
            aria-label={segments.map((s) => `${s.count} ${s.label}`).join(', ')}
          >
            {segments
              .filter((s) => s.count > 0)
              .map((s) => (
                <div key={s.label} className={s.color} style={{ flexGrow: s.count }} />
              ))}
          </div>
        )}
        <p className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[13px] text-muted-foreground">
          {[...segments, { label: 'alumni', count: counts.alumni, color: '' }].map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              {s.color && <span className={`w-2 h-2 rounded-[3px] ${s.color}`} />}
              <span className="font-semibold text-foreground tabular-nums">{s.count}</span>
              {s.label}
            </span>
          ))}
        </p>

        {shown.length > 0 && (
          <div className="border-t border-border mt-4 pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">
              Officers
            </h3>
            <ul>
              {shown.map((o) => (
                <li key={`${o.person_id}-${o.position_title}`}>
                  <Link
                    href={`${base}/members/${o.person_id}`}
                    className="flex items-center gap-3 py-1.5 group"
                  >
                    <Avatar name={o.person_name} />
                    <span className="flex-1 min-w-0 text-sm text-foreground truncate group-hover:text-brand transition-colors">
                      {o.person_name}
                    </span>
                    <span className="text-[13px] text-muted-foreground shrink-0">
                      {o.position_title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {officers.length > shown.length && (
              <Link href={`${base}/officers`} className={`${LINK} inline-block mt-2`}>
                All {officers.length} officers
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export function RecentDocuments({
  base,
  documents,
}: {
  base: string
  documents: { id: string; title: string; detail: string }[]
}) {
  if (documents.length === 0) return null
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={HEADING}>Recent documents</h2>
        <Link href={`${base}/documents`} className={LINK}>
          All documents
        </Link>
      </div>
      <ul className={LIST}>
        {documents.map((doc) => (
          <li key={doc.id}>
            <Link href={`${base}/documents/${doc.id}`} className={`${ROW} group`}>
              <FileText size={18} className="text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-foreground truncate group-hover:text-brand transition-colors">
                  {doc.title}
                </span>
                <span className={ROW_DETAIL}>{doc.detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
        className="grid rounded-2xl border border-border bg-card py-4 text-center divide-x divide-border"
        style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
      >
        {stats.map((s) => (
          <div key={s.label} className="px-2">
            <p className="text-2xl font-semibold tabular-nums text-foreground">{s.value}</p>
            <p className="text-[13px] text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className={HEADING}>Waiting on you</h2>
        {waiting === 0 ? (
          <AllClear>Nothing is waiting for your review.</AllClear>
        ) : (
          <ul className={LIST}>
            {receipts.map((r) => (
              <li key={r.id} className={ROW}>
                <Avatar name={r.submitterName} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold text-foreground truncate">
                    Receipt · {formatCents(Math.round(r.amount * 100))}
                  </span>
                  <span className="block text-[13px] text-muted-foreground truncate">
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
                  <span className="block text-[15px] font-semibold text-foreground truncate">
                    {s.requirementTitle}
                  </span>
                  <span className="block text-[13px] text-muted-foreground truncate">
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
        <h2 className={HEADING}>Who’s behind</h2>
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
                  <Link href={`${base}/requirements/${b.id}`} className="block px-4 py-3.5 md:px-5">
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold text-foreground truncate">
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
                        className="block h-full rounded-full bg-brand"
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
      className={`${PILL} bg-foreground text-background hover:bg-foreground/90 gap-2 px-4 py-2 text-sm`}
    >
      <Receipt size={16} aria-hidden="true" />
      Add receipt
    </Link>
  )
}
