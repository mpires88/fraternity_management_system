/**
 * The review committee (Phase 20.10, PLAN decision 8). Pure: the database
 * refers, decides and guards (migration 20261221000016); this shapes what
 * the screens say.
 */

export type ReviewDecisionKind = 'no_action' | 'new_deadline' | 'follow_up' | 'status_change'
export type ReviewCaseStatus = 'open' | 'waiting' | 'closed'

export type ReviewItem = {
  assignment_id: string
  requirement_id: string
  title: string
  kind: string
  due_at: string | null
  amount_cents: number | null
  quota_target: number | null
  quota_unit: string | null
  status: string
  progress: number
  note: string | null
  voided: boolean
  is_follow_up: boolean
  referred_at: string
  /** the member's newest request to be excused from it, if any */
  excuse: {
    status: 'pending' | 'granted' | 'declined'
    reason: string
    decision_note: string | null
    created_at: string
  } | null
}

export type ReviewDecision = {
  id: string
  decision: ReviewDecisionKind
  note: string
  decided_by_name: string
  decided_at: string
  new_due_at: string | null
  follow_up_title: string | null
  status_name: string | null
}

export type ReviewCase = {
  id: string
  person_id: string
  person_name: string
  term_id: string
  status: ReviewCaseStatus
  opened_at: string
  waiting_until: string | null
  closed_at: string | null
  items: ReviewItem[]
  decisions: ReviewDecision[]
}

export type ReviewList = {
  can_decide: boolean
  committee_name: string | null
  grace_days: number
  cases: ReviewCase[]
}

export const REVIEW_DECISIONS: { value: ReviewDecisionKind; label: string; help: string }[] = [
  {
    value: 'new_deadline',
    label: 'New deadline',
    help: 'Give more time. If it is still unfinished on that date, the case comes back.',
  },
  {
    value: 'follow_up',
    label: 'Follow-up obligation',
    help: 'A fine or a task for this member only, with its own due date, run by the committee.',
  },
  {
    value: 'status_change',
    label: 'Change of status',
    help: 'Change how the member stands in the group. It takes effect as soon as you record it.',
  },
  {
    value: 'no_action',
    label: 'No action',
    help: 'Close the case. What was unfinished stays on the member’s record.',
  },
]

export type ItemState = 'unfinished' | 'finished' | 'excused' | 'void'

export function itemState(item: Pick<ReviewItem, 'status' | 'voided'>): ItemState {
  if (item.voided) return 'void'
  if (item.status === 'complete') return 'finished'
  if (item.status === 'waived') return 'excused'
  return 'unfinished'
}

export const ITEM_STATE_LABELS: Record<ItemState, string> = {
  unfinished: 'Unfinished',
  finished: 'Finished since',
  excused: 'Excused since',
  void: 'No longer counts',
}

export function unfinishedCount(c: Pick<ReviewCase, 'items'>): number {
  return c.items.filter((i) => itemState(i) === 'unfinished').length
}

/** Whole days past the due date; 0 when not due yet or undated. */
export function overdueDays(dueAt: string | null, now: Date = new Date()): number {
  if (!dueAt) return 0
  const ms = now.getTime() - new Date(dueAt).getTime()
  return ms <= 0 ? 0 : Math.floor(ms / 86_400_000)
}

/** "12 days overdue" / "Due today" / null when there is nothing to say. */
export function overdueLabel(dueAt: string | null, now: Date = new Date()): string | null {
  if (!dueAt) return null
  if (new Date(dueAt).getTime() > now.getTime()) return null
  const days = overdueDays(dueAt, now)
  if (days === 0) return 'Due today'
  return `${days} ${days === 1 ? 'day' : 'days'} overdue`
}

const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** How far along an unfinished item is, e.g. "6 of 10 hours". */
export function itemProgress(item: ReviewItem): string | null {
  if (item.status === 'submitted') return 'Waiting for an officer to confirm'
  if (item.kind === 'payment' && item.amount_cents) {
    return `${dollars(item.progress)} of ${dollars(item.amount_cents)} paid`
  }
  if (item.kind === 'quota' && item.quota_target) {
    return `${item.progress} of ${item.quota_target} ${item.quota_unit ?? ''}`.trim()
  }
  if (item.kind === 'attendance_rate' && item.quota_target) {
    return `${Math.round(item.progress)}% so far, needs ${item.quota_target}%`
  }
  return null
}

/** "Asked to be excused: …" / "Excuse declined: …" under an item. */
export function excuseLine(excuse: ReviewItem['excuse']): string | null {
  if (!excuse) return null
  if (excuse.status === 'pending') return `Asked to be excused: ${excuse.reason}`
  if (excuse.status === 'declined') {
    return excuse.decision_note
      ? `Excuse declined (${excuse.decision_note}). They wrote: ${excuse.reason}`
      : `Excuse declined. They wrote: ${excuse.reason}`
  }
  return `Excuse granted: ${excuse.reason}`
}

export type SplitCases = { open: ReviewCase[]; waiting: ReviewCase[]; closed: ReviewCase[] }

/** Open (oldest first: longest waiting), parked (soonest date first), closed (newest first). */
export function splitCases(cases: ReviewCase[]): SplitCases {
  const by = (s: ReviewCaseStatus) => cases.filter((c) => c.status === s)
  return {
    open: by('open').sort((a, b) => a.opened_at.localeCompare(b.opened_at)),
    waiting: by('waiting').sort((a, b) =>
      (a.waiting_until ?? '').localeCompare(b.waiting_until ?? '')
    ),
    closed: by('closed').sort((a, b) => (b.closed_at ?? '').localeCompare(a.closed_at ?? '')),
  }
}

/** What a recorded decision did, in a few words (dates are added by the screen). */
export function decisionSummary(d: ReviewDecision): string {
  switch (d.decision) {
    case 'no_action':
      return 'No action'
    case 'new_deadline':
      return 'New deadline'
    case 'follow_up':
      return d.follow_up_title ? `Follow-up: ${d.follow_up_title}` : 'Follow-up obligation'
    case 'status_change':
      return d.status_name ? `Status changed to ${d.status_name}` : 'Status changed'
  }
}

/** A closed case with no decision closed by itself: everything was finished. */
export function closedReason(c: ReviewCase): string {
  const last = c.decisions[0]
  if (!last || (c.closed_at && last.decided_at < c.closed_at && unfinishedCount(c) === 0)) {
    return 'Closed: nothing left unfinished'
  }
  return `Closed: ${decisionSummary(last)}`
}

export type DecisionForm = {
  decision: ReviewDecisionKind
  note: string
  /** yyyy-mm-dd in chapter time, for a new deadline or a follow-up */
  dueDate: string
  followUpKind: 'task' | 'payment'
  followUpTitle: string
  followUpDollars: string
  statusId: string
}

export const REVIEW_NOTE_MIN = 3
export const REVIEW_NOTE_MAX = 2000

/** Why the form cannot be sent yet, or null. `today` is yyyy-mm-dd in chapter time. */
export function decisionProblem(form: DecisionForm, today: string): string | null {
  if (form.note.trim().length < REVIEW_NOTE_MIN) return 'Write a note explaining the decision.'
  if (form.decision === 'new_deadline' || form.decision === 'follow_up') {
    if (!form.dueDate) return 'Choose a date.'
    if (form.dueDate <= today) return 'Choose a date after today.'
  }
  if (form.decision === 'follow_up') {
    if (form.followUpTitle.trim().length < 3) return 'Give the follow-up a title.'
    if (form.followUpKind === 'payment') {
      const cents = Math.round(Number(form.followUpDollars) * 100)
      if (!Number.isFinite(cents) || cents <= 0) return 'Enter the amount of the fine.'
    }
  }
  if (form.decision === 'status_change' && !form.statusId) return 'Choose the new status.'
  return null
}
