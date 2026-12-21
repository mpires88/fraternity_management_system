import { Scale } from 'lucide-react'
import { formatInZone } from '@/lib/utils/dates'
import {
  decisionSummary,
  itemProgress,
  itemState,
  overdueLabel,
  type ReviewCase,
  unfinishedCount,
} from '@/lib/utils/review'

const DAY = { month: 'short', day: 'numeric', year: 'numeric' } as const

/**
 * Shown to a member who was referred to the review committee (Phase 20.10):
 * that they were, for what, and what was decided. Closed cases are not shown.
 */
export function MyReviewCase({
  cases,
  committeeName,
  timeZone,
}: {
  cases: ReviewCase[]
  committeeName: string | null
  timeZone: string
}) {
  const active = cases.filter((c) => c.status !== 'closed')
  if (active.length === 0) return null
  const name = committeeName ?? 'review committee'
  const day = (iso: string) => formatInZone(iso, timeZone, DAY)

  return (
    <div className="mb-6 space-y-3">
      {active.map((c) => {
        const open = c.items.filter((i) => itemState(i) === 'unfinished')
        const last = c.decisions[0]
        return (
          <section
            key={c.id}
            className="rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4"
          >
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Scale size={17} className="shrink-0 text-warning" aria-hidden="true" />
              {c.status === 'waiting' && c.waiting_until
                ? `The ${name} gave you until ${day(c.waiting_until)}`
                : `You were referred to the ${name}`}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {c.status === 'waiting'
                ? 'If something below is still unfinished then, your case goes back to the committee.'
                : `${unfinishedCount(c)} of your requirements stayed unfinished past the due date. The committee will record a decision, and you will be told. Finishing them closes the case.`}
            </p>
            {open.length > 0 && (
              <ul className="mt-2.5 space-y-1 text-sm">
                {open.map((item) => {
                  const detail = [itemProgress(item), overdueLabel(item.due_at)]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <li key={item.assignment_id}>
                      <span className="font-medium text-foreground">{item.title}</span>
                      {item.is_follow_up && (
                        <span className="text-muted-foreground"> · set by the committee</span>
                      )}
                      {detail && <span className="text-muted-foreground"> · {detail}</span>}
                    </li>
                  )
                })}
              </ul>
            )}
            {last && (
              <p className="mt-2.5 text-[13px] text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Decision, {day(last.decided_at)}: {decisionSummary(last)}.
                </span>{' '}
                “{last.note}” ({last.decided_by_name})
              </p>
            )}
          </section>
        )
      })}
    </div>
  )
}
