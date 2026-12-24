import { Award as AwardIcon, GitBranch } from 'lucide-react'
import Link from 'next/link'
import {
  AddPastOfficersButton,
  RemovePastOfficerButton,
} from '@/components/history/past-officers-editor'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { TAG } from '@/components/members/member-styles'
import type { HistoryOptions } from '@/dal/chapter-history'
import { type HistoryYear, historySummary } from '@/lib/utils/chapter-history'

/** Officers of every term and awards of every year, newest first. */
export function ChapterHistory({
  base,
  groupName,
  years,
  memberBase,
  editor,
  today,
}: {
  base: string
  groupName: string
  years: HistoryYear[]
  /** where a name links to; null when the viewer cannot open the roster */
  memberBase: string | null
  /** what an admin needs to add officers of earlier semesters; null for everyone else */
  editor: { options: HistoryOptions; people: { id: string; full_name: string }[] } | null
  /** YYYY-MM-DD in the group's zone */
  today: string
}) {
  const name = (id: string, text: string) =>
    memberBase ? (
      <Link href={`${memberBase}/${id}`} className="hover:underline">
        {text}
      </Link>
    ) : (
      text
    )
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
            History
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {groupName}: who held each office, and the awards of each year.
            {years.length > 0 && ` ${historySummary(years)}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editor && (
            <AddPastOfficersButton
              options={editor.options}
              people={editor.people}
              thisYear={Number(today.slice(0, 4))}
            />
          )}
          <Link href={`${base}/members/family-lines`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
            <GitBranch size={14} aria-hidden="true" />
            Family lines
          </Link>
          <Link href={`${base}/members/awards`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
            <AwardIcon size={14} aria-hidden="true" />
            Awards
          </Link>
        </div>
      </div>

      {years.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">No history recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            This page fills in as officers are entered each term and awards are recorded. Admins can
            add officers of earlier semesters here, and past awards on the Awards page.
          </p>
        </div>
      ) : (
        <ol className="space-y-5">
          {years.map((y) => (
            <li key={y.year} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {y.year}
              </h2>
              {y.terms.map((t) => (
                <section key={t.term_id} className="mt-4">
                  <h3 className="mb-2 text-sm font-semibold text-foreground">{t.name} officers</h3>
                  <dl className="grid grid-cols-1 gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
                    {t.offices.map((o) => (
                      <div key={o.position_id} className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{o.title}</dt>
                        <dd className="text-right font-medium text-foreground">
                          {o.holders.map((h, i) => (
                            <span key={h.person_id}>
                              {i > 0 && ', '}
                              {name(h.person_id, h.full_name)}
                              {h.is_acting && ' (acting)'}
                              {editor && t.ends_on < today && (
                                <RemovePastOfficerButton
                                  assignmentId={h.assignment_id}
                                  label={`${h.full_name} as ${o.title}, ${t.name}`}
                                />
                              )}
                            </span>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {y.awards.length > 0 && (
                <section className="mt-4">
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Awards</h3>
                  <ul className="space-y-1.5 text-sm">
                    {y.awards.map((a) => (
                      <li
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-x-4"
                      >
                        <span className="flex items-center gap-2 text-muted-foreground">
                          {a.name}
                          {a.source === 'national' && <span className={TAG}>National</span>}
                        </span>
                        <span className="text-right font-medium text-foreground">
                          {a.person_id ? name(a.person_id, a.person_name ?? '') : groupName}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
