'use client'

import { Printer } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import { formatDay } from '@/lib/utils/dates'
import {
  averagePresent,
  dollars,
  loggedByUnit,
  memberTotal,
  percent,
  requirementTotals,
  settledPercent,
  type TermReport,
} from '@/lib/utils/term-report'

const TH = 'px-3 py-2 text-left text-xs font-semibold text-muted-foreground'
const TD = 'px-3 py-2.5 text-sm text-foreground'
const NUM = 'text-right tabular-nums'

/** One term of a group in totals. Read only; prints cleanly. */
export function TermReportView({
  base,
  groupName,
  terms,
  report,
  today,
}: {
  base: string
  groupName: string
  terms: { id: string; name: string }[]
  report: TermReport | null
  today: string
}) {
  const router = useRouter()
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
            Semester report
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {groupName}
            {report &&
              ` · ${report.term.name} · ${formatDay(report.term.starts_on)} to ${formatDay(report.term.ends_on)}`}
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground print:hidden">
            Totals only, no member's individual record. Admins, the presiding officer and platform
            admins can open this page.
          </p>
        </div>
        {terms.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              aria-label="Term"
              value={report?.term.id ?? ''}
              onChange={(e) => router.push(`${base}/reports?term=${e.target.value}`)}
              className={`${FIELD_INPUT} w-auto`}
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className={`${PILL} ${PILL_QUIET} gap-1.5`}
            >
              <Printer size={14} aria-hidden="true" />
              Print
            </button>
          </div>
        )}
      </div>
      {report ? (
        <Report report={report} today={today} />
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">No term to report on yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Once the group has a term, its report appears here.
          </p>
        </div>
      )}
    </div>
  )
}

function Report({ report, today }: { report: TermReport; today: string }) {
  const totals = requirementTotals(report.requirements)
  const settled = percent(totals.finished + totals.excused, totals.assigned)
  const logged = loggedByUnit(report.requirements)
  const eventCount = report.events.reduce((n, e) => n + e.events, 0)
  const { money } = report
  const running = report.term.ends_on >= today
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Members"
          value={report.members_known ? String(memberTotal(report.members)) : '–'}
          note={
            report.members_known
              ? `${running ? 'Today' : `On ${formatDay(report.members_as_of)}`}, alumni not counted`
              : 'Not recorded for this term'
          }
        />
        <Stat
          label="Requirements settled"
          value={settled === null ? '–' : `${settled}%`}
          note={
            totals.assigned > 0
              ? `${totals.finished + totals.excused} of ${totals.assigned} obligations`
              : 'None assigned'
          }
        />
        <Stat label="Events held" value={String(eventCount)} />
        <Stat
          label="Spent"
          value={dollars(money.spent_cents)}
          note={
            money.has_budget ? `of ${dollars(money.budget_cents)} budgeted` : 'No approved budget'
          }
        />
      </div>
      {running && (
        <p className="rounded-xl bg-muted px-4 py-3 text-[13px] text-foreground">
          This term is still running, so these numbers will keep changing until it ends.
        </p>
      )}

      <Section
        title="Requirements"
        empty={report.requirements.length === 0 && 'No requirements were published for this term.'}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-border">
                <th className={TH}>Requirement</th>
                <th className={`${TH} ${NUM}`}>Assigned</th>
                <th className={`${TH} ${NUM}`}>Finished</th>
                <th className={`${TH} ${NUM}`}>Excused</th>
                <th className={`${TH} ${NUM}`}>Not finished</th>
                <th className={`${TH} ${NUM}`}>Settled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.requirements.map((r) => {
                const pct = settledPercent(r)
                return (
                  <tr key={r.id}>
                    <td className={TD}>{r.title}</td>
                    <td className={`${TD} ${NUM}`}>{r.assigned}</td>
                    <td className={`${TD} ${NUM}`}>{r.finished}</td>
                    <td className={`${TD} ${NUM}`}>{r.excused}</td>
                    <td className={`${TD} ${NUM}`}>{r.unfinished}</td>
                    <td className={`${TD} ${NUM}`}>{pct === null ? '–' : `${pct}%`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {logged.length > 0 && (
          <p className="mt-3 border-t border-border pt-3 text-sm text-foreground">
            <span className="font-semibold">Logged this term: </span>
            {logged.map((l) => `${l.total.toLocaleString('en-US')} ${l.unit}`).join(' · ')}
          </p>
        )}
        {report.review.opened > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            Review cases opened: {report.review.opened}
            {report.review.still_open > 0
              ? `, ${report.review.still_open} still open`
              : ', all closed'}
          </p>
        )}
      </Section>

      <Section
        title="Events and attendance"
        empty={report.events.length === 0 && 'No events this term.'}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px]">
            <thead>
              <tr className="border-b border-border">
                <th className={TH}>Kind of event</th>
                <th className={`${TH} ${NUM}`}>Held</th>
                <th className={`${TH} ${NUM}`}>With attendance</th>
                <th className={`${TH} ${NUM}`}>Average present</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.events.map((e) => (
                <tr key={e.category}>
                  <td className={TD}>{e.category}</td>
                  <td className={`${TD} ${NUM}`}>{e.events}</td>
                  <td className={`${TD} ${NUM}`}>{e.with_attendance}</td>
                  <td className={`${TD} ${NUM}`}>{averagePresent(e) ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title="Money">
          <dl className="space-y-2 text-sm">
            <Row
              label="Approved budget"
              value={money.has_budget ? dollars(money.budget_cents) : 'None'}
            />
            <Row label="Spent (approved or paid)" value={dollars(money.spent_cents)} />
            {money.has_budget && (
              <Row
                label="Left in the budget"
                value={dollars(money.budget_cents - money.spent_cents)}
              />
            )}
            <Row label="Waiting for approval" value={dollars(money.waiting_cents)} />
            <Row label="Reimbursement requests" value={String(money.requests)} />
          </dl>
        </Section>
        <Section title="Members">
          {report.members_known ? (
            <>
              <dl className="space-y-2 text-sm">
                {report.members.map((m) => (
                  <Row key={m.status} label={m.status} value={String(m.count)} />
                ))}
              </dl>
              <p className="mt-3 text-[13px] text-muted-foreground">
                {running
                  ? 'The members today.'
                  : `The members on ${formatDay(report.members_as_of)}, the last day of the term.`}{' '}
                Alumni are not counted; someone who has become an alumnus since still counts here.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              The roster was not being recorded yet when this term ended, so the members at that
              time are not known.
              {report.members_with_requirements > 0 &&
                ` ${report.members_with_requirements} people had requirements that term.`}
            </p>
          )}
        </Section>
        <Section
          title="Officers"
          empty={report.officers.length === 0 && 'No officers were entered for this term.'}
        >
          <dl className="space-y-2 text-sm">
            {report.officers.map((o) => (
              <Row key={o.title} label={o.title} value={o.names.join(', ')} />
            ))}
          </dl>
        </Section>
        <Section
          title="Awards"
          empty={report.awards.length === 0 && 'No awards recorded for these years.'}
        >
          <ul className="space-y-2 text-sm">
            {report.awards.map((a) => (
              <li key={`${a.name}-${a.year}-${a.recipient}`} className="flex justify-between gap-4">
                <span className="text-foreground">
                  {a.name}
                  {a.source === 'national' ? ' (national)' : ''}
                </span>
                <span className="text-right text-muted-foreground">
                  {a.recipient ?? 'The group'} · {a.year}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

function Section({
  title,
  empty,
  children,
}: {
  title: string
  empty?: string | false
  children: ReactNode
}) {
  return (
    <section className="break-inside-avoid rounded-2xl border border-border bg-card p-5">
      <h2 className="mb-3 text-[15px] font-semibold text-foreground">{title}</h2>
      {empty ? <p className="text-sm text-muted-foreground">{empty}</p> : children}
    </section>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground tabular-nums">{value}</dd>
    </div>
  )
}
