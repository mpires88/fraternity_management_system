/**
 * The to-do list (Phase 27.1): turns what is waiting on someone as an
 * officer, admin or committee member into rows for the screen. The rows
 * come from `get_my_waiting_items`, which only returns what the person can
 * act on. Pure.
 */
import { dueDate, dueLabel } from '@/lib/utils/home'

export type WaitingKind =
  | 'verify'
  | 'excuse'
  | 'reimbursement'
  | 'payment'
  | 'join_request'
  | 'minutes'
  | 'agenda_request'
  | 'review_case'
  | 'change_proposal'
  | 'issue'
  | 'transition_note'

/** One line as the database returns it. */
export type WaitingItem = {
  kind: WaitingKind
  id: string
  /** the requirement or event to open, where the kind has one */
  ref: string | null
  title: string
  /** a person's name, or a short qualifier (term name, issue priority) */
  who: string | null
  due: string | null
  since: string
}

export type WaitingRow = {
  key: string
  kind: WaitingKind
  /** short label in the pill: "Verify", "Receipt" */
  tag: string
  title: string
  detail: string
  /** path under the group's address, e.g. "/requirements/…" */
  path: string
  /** the button's word */
  action: string
  overdue: boolean
}

const PRIORITY: Record<string, string> = {
  emergency: 'Emergency',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

function describe(i: WaitingItem): Omit<WaitingRow, 'key' | 'kind' | 'overdue' | 'detail'> & {
  detail: string
} {
  const who = i.who ?? 'A member'
  switch (i.kind) {
    case 'verify':
      return {
        tag: 'Verify',
        title: i.title,
        detail: `${who} submitted this`,
        path: `/requirements/${i.ref}`,
        action: 'Review',
      }
    case 'excuse':
      return {
        tag: 'Excuse',
        title: i.title,
        detail: `${who} asked to be excused`,
        path: `/requirements/${i.ref}`,
        action: 'Answer',
      }
    case 'reimbursement':
      return {
        tag: 'Receipt',
        title: i.title,
        detail: `From ${who} · waiting for approval`,
        path: '/reimbursements',
        action: 'Review',
      }
    case 'payment':
      return {
        tag: 'Pay',
        title: i.title,
        detail: `Approved · pay back ${who}`,
        path: '/reimbursements',
        action: 'Open',
      }
    case 'join_request':
      return {
        tag: 'Join',
        title: `${i.title} asked to join`,
        detail: 'Link to a profile or decline',
        path: '/members/requests',
        action: 'Answer',
      }
    case 'minutes':
      return {
        tag: 'Minutes',
        title: i.title,
        detail: 'The minutes are still a draft',
        path: `/events/${i.ref}`,
        action: 'Open',
      }
    case 'agenda_request':
      return {
        tag: 'Agenda',
        title: i.title,
        detail: `${who} asked for time on the agenda`,
        path: `/events/${i.ref}`,
        action: 'Answer',
      }
    case 'review_case':
      return {
        tag: 'Review',
        title: i.title,
        detail: `Unfinished obligations${i.who ? ` · ${i.who}` : ''}`,
        path: '/requirements/review',
        action: 'Open',
      }
    case 'change_proposal':
      return {
        tag: 'Change',
        title: i.title,
        detail: `${who} proposed a change`,
        path: `/requirements/${i.ref}`,
        action: 'Decide',
      }
    case 'issue':
      return {
        tag: 'Issue',
        title: i.title,
        detail: `Assigned to you${i.who && PRIORITY[i.who] ? ` · ${PRIORITY[i.who]}` : ''}`,
        path: '/issues',
        action: 'Open',
      }
    case 'transition_note':
      return {
        tag: 'Note',
        title: `Transition note: ${i.title}`,
        detail: `${i.who ? `For ${i.who} · ` : ''}your successor will read it`,
        path: '/officers/notes',
        action: 'Write',
      }
  }
}

/** The feature a kind of line belongs to. Kinds not listed are in every group. */
const FEATURE_OF_KIND: Partial<Record<WaitingKind, string>> = {
  reimbursement: 'budget',
  payment: 'budget',
  join_request: 'members',
  transition_note: 'members',
  minutes: 'events',
  agenda_request: 'events',
  issue: 'issues',
}

/**
 * Drops the lines whose page the group cannot open: a feature it has switched
 * off, or one its plan leaves out. Pass the group's features as the pages see
 * them (the plan already applied).
 */
export function reachableItems(
  items: WaitingItem[],
  features: Record<string, boolean> | null | undefined
): WaitingItem[] {
  return items.filter((i) => {
    const key = FEATURE_OF_KIND[i.kind]
    return !key || features?.[key] === true
  })
}

/**
 * Rows for the screen: overdue first, then by due date, then whatever has
 * waited longest. An emergency issue counts as overdue from the start.
 */
export function waitingRows(items: WaitingItem[], today: string, timeZone?: string): WaitingRow[] {
  return items
    .map((i) => {
      const d = dueDate(i.due, timeZone)
      const row = describe(i)
      const due = dueLabel(i.due, today, timeZone)
      return {
        ...row,
        key: `${i.kind}-${i.id}`,
        kind: i.kind,
        detail: due ? `${row.detail} · ${due}` : row.detail,
        overdue: (d !== null && d < today) || (i.kind === 'issue' && i.who === 'emergency'),
        sort: `${d ?? '9999-99-99'} ${i.since}`,
      }
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.sort.localeCompare(b.sort))
    .map(({ sort: _sort, ...row }) => row)
}

const NOUNS: Record<WaitingKind, [string, string]> = {
  verify: ['to verify', 'to verify'],
  excuse: ['excuse', 'excuses'],
  reimbursement: ['receipt', 'receipts'],
  payment: ['to pay', 'to pay'],
  join_request: ['join request', 'join requests'],
  minutes: ['set of minutes', 'sets of minutes'],
  agenda_request: ['agenda request', 'agenda requests'],
  review_case: ['review case', 'review cases'],
  change_proposal: ['change to decide', 'changes to decide'],
  issue: ['issue', 'issues'],
  transition_note: ['note to write', 'notes to write'],
}

/** "3 to verify, 2 receipts" — the two biggest kinds, then "and N more". */
export function waitingSummary(rows: { kind: WaitingKind }[]): string {
  const counts = new Map<WaitingKind, number>()
  for (const r of rows) counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1)
  const parts = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const shown = parts.slice(0, 2).map(([kind, n]) => `${n} ${NOUNS[kind][n === 1 ? 0 : 1]}`)
  const rest = parts.slice(2).reduce((n, [, c]) => n + c, 0)
  return rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ')
}
