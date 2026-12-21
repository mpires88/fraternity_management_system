'use client'

import Link from 'next/link'
import { ExcuseRequestPanel } from '@/components/requirements/excuse-request-panel'
import { AssignmentItem, type Tone } from '@/components/requirements/my-requirements'
import { type ProgramInfo, ProgramTag } from '@/components/requirements/requirement-detail'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { AssignmentRow, ProgressEntryRow } from '@/dal/requirements'
import { formatDay } from '@/lib/utils/dates'
import { bucketChecklist } from '@/lib/utils/home'
import {
  type EntryConfirmation,
  entryAmountLabel,
  entryConfirmationSummary,
  entryState,
} from '@/lib/utils/requirement-entries'
import type { MyExcuseRequest } from '@/lib/utils/requirement-excuses'

const KIND_LABELS: Record<string, string> = {
  task: 'Task',
  payment: 'Payment',
  attendance: 'Attendance',
  quota: 'Quota',
}

const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const CARD = 'rounded-2xl border border-border bg-card'

type Props = {
  requirement: {
    title: string
    description: string | null
    kind: string
    due_at: string | null
    entry_confirmation?: EntryConfirmation
    count_each_person_once?: boolean
  }
  /** the program it is part of, if any */
  program?: ProgramInfo | null
  /** null when the requirement is not assigned to the viewer */
  assignment: AssignmentRow | null
  /** the viewer's own logged progress, newest first */
  entries: ProgressEntryRow[]
  /** the viewer's newest request to be excused from it, if any */
  excuseRequest?: MyExcuseRequest
  /** set for someone who also runs this requirement: the everyone-at-once view */
  everyoneHref?: string
  today: string
  timeZone: string
}

/** What a member sees for one requirement: what it is, and where they stand on it. */
export function MyRequirementDetail({
  requirement,
  program,
  assignment,
  entries,
  excuseRequest,
  everyoneHref,
  today,
  timeZone,
}: Props) {
  let tone: Tone = 'open'
  if (assignment) {
    const b = bucketChecklist([assignment], today, timeZone)
    if (b.doneCount > 0) tone = 'done'
    else if (b.waiting.length > 0) tone = 'waiting'
    else if (b.overdue.length > 0) tone = 'overdue'
  }
  const unit = assignment?.requirement.quota_unit ?? ''
  const entrySummary =
    requirement.kind === 'quota'
      ? entryConfirmationSummary(
          requirement.entry_confirmation ?? 'runners',
          requirement.count_each_person_once ?? false
        )
      : null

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
        {entrySummary && <p className="text-sm text-muted-foreground mt-0.5">{entrySummary}</p>}
        {program && (
          <div className="mt-2">
            <ProgramTag program={program} />
          </div>
        )}
      </div>

      {everyoneHref && (
        <p className="rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          This is your own part. You also run this requirement.{' '}
          <Link href={everyoneHref} className="font-semibold text-brand hover:underline">
            See everyone’s progress
          </Link>
        </p>
      )}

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

      {assignment && (
        <ExcuseRequestPanel
          assignmentId={assignment.id}
          assignmentStatus={assignment.status}
          requirementTitle={requirement.title}
          latest={excuseRequest}
        />
      )}

      {entries.length > 0 && (
        <section>
          <h2 className={HEADING}>What you have logged</h2>
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {entries.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-4 py-3 md:px-5"
              >
                <span className="flex-1 min-w-48">
                  <span className="block text-sm font-semibold text-foreground tabular-nums">
                    {entryAmountLabel(e.amount, unit, e.with_person_name)}
                  </span>
                  <span className="block text-[13px] text-muted-foreground truncate">
                    {[formatDay(e.occurred_on), e.note].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {entryState(e).label && (
                  <span
                    className={`rounded-full text-[11.5px] font-semibold px-2.5 py-1 shrink-0 ${
                      entryState(e).counts
                        ? 'bg-success/10 text-success'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {entryState(e).label}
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
