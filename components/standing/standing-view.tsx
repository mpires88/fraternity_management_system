import { ArrowLeft, Check, CircleDashed, Clock, Scale, X } from 'lucide-react'
import Link from 'next/link'
import { TAG } from '@/components/members/member-styles'
import { formatDay } from '@/lib/utils/dates'
import { closedReason, decisionSummary } from '@/lib/utils/review'
import {
  STANDING_LABELS,
  type StandingState,
  type StandingTerm,
  standingSummary,
} from '@/lib/utils/standing'

const ICONS: Record<StandingState, typeof Check> = {
  finished: Check,
  excused: CircleDashed,
  waiting: Clock,
  open: Clock,
  unfinished: X,
}
const TONE: Record<StandingState, string> = {
  finished: 'bg-success/10 text-success',
  excused: 'bg-muted text-muted-foreground',
  waiting: 'bg-muted text-muted-foreground',
  open: 'bg-muted text-muted-foreground',
  unfinished: 'bg-destructive/10 text-destructive',
}

/** A member's requirements, excuses and review decisions, term by term. */
export function StandingView({
  terms,
  back,
  name,
}: {
  terms: StandingTerm[]
  back: { href: string; label: string }
  /** null on the member's own page */
  name: string | null
}) {
  return (
    <div>
      <Link
        href={back.href}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        {back.label}
      </Link>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
        {name ? `${name}: standing` : 'My standing'}
      </h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {name
          ? 'Their requirements, excuses and review decisions, term by term. Only they and the admins see this page.'
          : 'Your requirements, excuses and review decisions, term by term. Only you and the admins see this page.'}
      </p>
      {terms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">Nothing recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Requirements appear here once they are assigned, and stay as a record after each term
            ends.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {terms.map((t) => (
            <section key={t.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-[17px] font-semibold text-foreground">{t.name}</h2>
                {t.current && <span className={TAG}>This term</span>}
                <p className="text-sm text-muted-foreground">{standingSummary(t.counts)}</p>
              </div>
              {t.items.length > 0 && (
                <ul className="mt-3 divide-y divide-border">
                  {t.items.map((i) => {
                    const Icon = ICONS[i.state]
                    return (
                      <li key={i.id} className="flex items-start gap-3 py-2.5">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${TONE[i.state]}`}
                        >
                          <Icon size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium text-foreground">
                            {i.title}
                          </p>
                          <p className="text-[13px] text-muted-foreground">
                            {STANDING_LABELS[i.state]}
                            {i.due_at && i.state !== 'finished' && i.state !== 'excused'
                              ? ` · due ${formatDay(i.due_at.slice(0, 10))}`
                              : ''}
                            {i.state === 'excused' && i.note ? ` · ${i.note}` : ''}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {t.cases.map((c) => (
                <div key={c.id} className="mt-3 rounded-xl bg-muted px-3.5 py-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Scale size={14} aria-hidden="true" className="text-muted-foreground" />
                    Review
                    <span className="font-normal text-muted-foreground">
                      opened {formatDay(c.opened_at.slice(0, 10))}
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] text-foreground">
                    {c.status === 'closed'
                      ? closedReason(c)
                      : c.status === 'waiting'
                        ? `Waiting${c.waiting_until ? ` until ${formatDay(c.waiting_until.slice(0, 10))}` : ''}`
                        : 'Open: the committee has not decided yet'}
                  </p>
                  {c.decisions.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {c.decisions.map((d) => (
                        <li key={d.id} className="text-[13px] text-muted-foreground">
                          <span className="font-medium text-foreground">{decisionSummary(d)}</span>
                          {` · ${formatDay(d.decided_at.slice(0, 10))} · ${d.decided_by_name}`}
                          <span className="block break-words">{d.note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
