/**
 * The publishing deadline for minutes (Phase 21.6). Pure: no database access.
 */

export type MinutesDeadline = {
  due_at: string | null
  /** the deadline has gone by with the minutes still a draft */
  passed_on: boolean
  /** names of the presiding officer(s) */
  presiding: string[]
  /** the reader presides (or is an admin) */
  i_preside: boolean
}

export type ReminderKind = 'due_soon' | 'passed_on' | 'told' | 'overdue'

/** The notification each reminder sends. */
export function minutesReminderTitle(kind: ReminderKind, meeting: string): string {
  switch (kind) {
    case 'due_soon':
      return `The minutes of "${meeting}" are due tomorrow`
    case 'passed_on':
      return `The minutes of "${meeting}" were not published in time and are now yours to finish`
    case 'told':
      return `The minutes of "${meeting}" are past their deadline and have gone to the presiding officer`
    case 'overdue':
      return `The minutes of "${meeting}" are still not published`
  }
}

/** What the note-taker's screen says about the deadline once the meeting has ended. */
export function deadlineNotice(
  deadline: MinutesDeadline | null | undefined,
  day: (iso: string) => string
): { title: string; body: string; late: boolean } {
  if (!deadline?.due_at) {
    return {
      title: 'Publish when the minutes are ready',
      body: 'They stay a draft until someone publishes them.',
      late: false,
    }
  }
  if (!deadline.passed_on) {
    return {
      title: `Publish by ${day(deadline.due_at)}`,
      body: 'You can keep this as a draft until then. After that it is the presiding officer’s to finish and publish.',
      late: false,
    }
  }
  const who = deadline.presiding.length > 0 ? deadline.presiding.join(' and ') : null
  return {
    title: `These minutes were due ${day(deadline.due_at)}`,
    body: deadline.i_preside
      ? 'They are now yours to finish and publish. Nothing is published until you do.'
      : who
        ? `They have gone to ${who} to finish and publish. You can still finish and publish them yourself.`
        : 'There is no presiding officer to pass them to. Please finish and publish them.',
    late: true,
  }
}
