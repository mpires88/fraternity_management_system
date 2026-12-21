import { CircleCheck } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import {
  excusedReasonLine,
  type ReadinessPerson,
  readinessLine,
  readinessTotals,
} from '@/lib/utils/readiness'

const CARD = 'rounded-2xl border border-border bg-card'
const TAG = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0'

type Props = {
  program: { name: string; earns_label: string | null; firmness: string }
  termName: string
  requirementCount: number
  /** set when the viewer runs only some of the program's requirements */
  partial: boolean
  people: ReadinessPerson[]
  /** `${base}/requirements` */
  requirementsHref: string
}

/**
 * The readiness list of one program (Phase 20.9): for each person, what is
 * finished, what was excused and why, and what is missing. It informs a
 * decision made elsewhere (a vote, a status change); it blocks nothing.
 */
export function ProgramReadiness({
  program,
  termName,
  requirementCount,
  partial,
  people,
  requirementsHref,
}: Props) {
  const totals = readinessTotals(people)
  return (
    <div>
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
        {program.name}: readiness
      </h1>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {termName} · {requirementCount} requirement{requirementCount !== 1 ? 's' : ''}
        {program.earns_label ? ` · Earns ${program.earns_label}` : ''}
      </p>
      {partial && (
        <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          This shows only the requirements you run. An admin sees the whole program.
        </p>
      )}

      {people.length === 0 ? (
        <div className={`${CARD} mt-6 px-5 py-10 text-center`}>
          <p className="text-sm font-semibold text-foreground">Nobody to show yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The list fills in once the program has published requirements that are given to members.
          </p>
        </div>
      ) : (
        <>
          <div className={`${CARD} mt-6 grid grid-cols-3 gap-4 px-5 py-5 md:px-6`}>
            <Stat value={totals.people} label={totals.people === 1 ? 'Person' : 'People'} />
            <Stat value={totals.ready} label="Nothing missing" tone="text-success" />
            <Stat
              value={totals.notReady}
              label="Something missing"
              tone={totals.notReady > 0 ? 'text-warning' : undefined}
            />
          </div>
          <p className="mt-3 text-[13px] text-muted-foreground">
            This list is for information. It does not stop anyone’s role or status from being
            changed.
          </p>

          <ul className="mt-5 space-y-3">
            {people.map((p) => (
              <li key={p.person_id} className={`${CARD} overflow-hidden`}>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3.5 md:px-5">
                  <MemberAvatar fullName={p.person_name} size="md" className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-foreground">
                      {p.person_name}
                    </p>
                    <p className="text-[13px] text-muted-foreground tabular-nums">
                      {readinessLine(p)}
                    </p>
                  </div>
                  {p.ready ? (
                    <span
                      className={`${TAG} inline-flex items-center gap-1 bg-success/15 text-success`}
                    >
                      <CircleCheck size={13} aria-hidden="true" />
                      Nothing missing
                    </span>
                  ) : (
                    <span className={`${TAG} bg-warning/15 text-warning`}>
                      {p.missing.length} missing
                    </span>
                  )}
                </div>

                {(p.missing.length > 0 || p.excused.length > 0) && (
                  <ul className="divide-y divide-border border-t border-border">
                    {p.missing.map((item) => (
                      <li
                        key={item.requirement_id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 md:px-5"
                      >
                        <span className="w-[68px] shrink-0 text-xs font-semibold text-warning">
                          Missing
                        </span>
                        <span className="min-w-0 flex-1 text-sm">
                          <Link
                            href={`${requirementsHref}/${item.requirement_id}`}
                            className="font-medium text-foreground hover:underline"
                          >
                            {item.title}
                          </Link>
                          {item.detail && (
                            <span className="text-muted-foreground"> · {item.detail}</span>
                          )}
                        </span>
                        {item.overdue && (
                          <span className={`${TAG} bg-destructive/10 text-destructive`}>
                            Overdue
                          </span>
                        )}
                      </li>
                    ))}
                    {p.excused.map((item) => (
                      <li
                        key={item.requirement_id}
                        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 md:px-5"
                      >
                        <span className="w-[68px] shrink-0 text-xs font-semibold text-muted-foreground">
                          Excused
                        </span>
                        <span className="min-w-0 flex-1 text-sm">
                          <Link
                            href={`${requirementsHref}/${item.requirement_id}`}
                            className="font-medium text-foreground hover:underline"
                          >
                            {item.title}
                          </Link>
                          <span className="text-muted-foreground">
                            {' · '}
                            {excusedReasonLine(item)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {p.finished.length > 0 && (
                  <details className="border-t border-border px-4 py-2.5 md:px-5">
                    <summary className="cursor-pointer text-[13px] font-semibold text-muted-foreground hover:text-foreground">
                      {p.finished.length} finished
                    </summary>
                    <ul className="mt-1.5 space-y-1 pb-1 text-sm text-muted-foreground">
                      {p.finished.map((item) => (
                        <li key={item.requirement_id}>{item.title}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Stat({ value, label, tone }: { value: number; label: string; tone?: string }) {
  return (
    <div>
      <p className={`text-3xl font-semibold tabular-nums ${tone ?? 'text-foreground'}`}>{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  )
}
