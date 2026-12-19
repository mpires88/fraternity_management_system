'use client'

import { AssignmentItem, type Tone } from '@/components/requirements/my-requirements'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { AssignmentRow, ProgressEntryRow } from '@/dal/requirements'
import { formatDay } from '@/lib/utils/dates'
import { bucketChecklist } from '@/lib/utils/home'

const KIND_LABELS: Record<string, string> = {
  task: 'Task',
  payment: 'Payment',
  attendance: 'Attendance',
  quota: 'Quota',
}

const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const CARD = 'rounded-2xl border border-border bg-card'

type Props = {
  requirement: { title: string; description: string | null; kind: string; due_at: string | null }
  /** null when the requirement is not assigned to the viewer */
  assignment: AssignmentRow | null
  /** the viewer's own logged progress, newest first */
  entries: ProgressEntryRow[]
  today: string
  timeZone: string
}

/** What a member sees for one requirement: what it is, and where they stand on it. */
export function MyRequirementDetail({ requirement, assignment, entries, today, timeZone }: Props) {
  let tone: Tone = 'open'
  if (assignment) {
    const b = bucketChecklist([assignment], today, timeZone)
    if (b.doneCount > 0) tone = 'done'
    else if (b.waiting.length > 0) tone = 'waiting'
    else if (b.overdue.length > 0) tone = 'overdue'
  }
  const unit = assignment?.requirement.quota_unit ?? ''

  return (
    <div className="max-w-3xl space-y-7">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          {requirement.title}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {KIND_LABELS[requirement.kind] ?? requirement.kind}
          {requirement.due_at && (
            <>
              {' · Due '}
              <DeadlineText iso={requirement.due_at} />
            </>
          )}
        </p>
      </div>

      {requirement.description && (
        <div className={`${CARD} px-5 py-4 text-sm text-foreground whitespace-pre-wrap`}>
          {requirement.description}
        </div>
      )}

      <section>
        <h2 className={HEADING}>Where you stand</h2>
        {assignment ? (
          <ul className={`${CARD} overflow-hidden`}>
            <AssignmentItem assignment={assignment} tone={tone} />
          </ul>
        ) : (
          <div className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>
            This requirement is not assigned to you.
          </div>
        )}
      </section>

      {entries.length > 0 && (
        <section>
          <h2 className={HEADING}>What you have logged</h2>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3.5 px-4 py-3 md:px-5">
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground tabular-nums">
                    {e.amount} {unit}
                  </span>
                  <span className="block text-[13px] text-muted-foreground truncate">
                    {[formatDay(e.occurred_on), e.note].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {e.approved_by === null && (
                  <span className="rounded-full bg-muted text-muted-foreground text-[11.5px] font-semibold px-2.5 py-1 shrink-0">
                    Waiting for an officer
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
