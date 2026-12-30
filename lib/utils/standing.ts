/**
 * Member standing (Phase 26.4): one member's requirements, excuses and
 * review decisions, term by term. Built from what requirements and the
 * review committee already record. Pure.
 */
import type { ReviewCase } from '@/lib/utils/review'

export type StandingTermInfo = {
  id: string
  name: string
  starts_on: string
  ends_on: string
}

export type StandingAssignment = {
  id: string
  term_id: string
  title: string
  due_at: string | null
  /** pending | submitted | complete | waived */
  status: string
  /** for an excused one, the recorded reason */
  note: string | null
}

export type StandingState = 'finished' | 'excused' | 'waiting' | 'open' | 'unfinished'

export const STANDING_LABELS: Record<StandingState, string> = {
  finished: 'Finished',
  excused: 'Excused',
  waiting: 'Waiting for an officer',
  open: 'In progress',
  unfinished: 'Not finished',
}

export type StandingItem = StandingAssignment & { state: StandingState }

export type StandingTerm = StandingTermInfo & {
  /** the term has not ended */
  current: boolean
  items: StandingItem[]
  counts: Record<StandingState, number>
  cases: ReviewCase[]
}

/**
 * Where one obligation stands. Something still owed is "in progress"
 * until its due date (or, with no due date, the end of its term) has
 * passed; after that it is "not finished". `today` is YYYY-MM-DD.
 */
export function standingState(
  a: Pick<StandingAssignment, 'status' | 'due_at'>,
  termEndsOn: string,
  today: string
): StandingState {
  if (a.status === 'complete') return 'finished'
  if (a.status === 'waived') return 'excused'
  if (a.status === 'submitted') return 'waiting'
  const deadline = a.due_at ? a.due_at.slice(0, 10) : termEndsOn
  return deadline < today ? 'unfinished' : 'open'
}

const ORDER: StandingState[] = ['unfinished', 'waiting', 'open', 'excused', 'finished']

/** Terms that have anything to show, newest first; inside a term, what needs attention first. */
export function buildStanding(
  terms: StandingTermInfo[],
  assignments: StandingAssignment[],
  cases: ReviewCase[],
  today: string
): StandingTerm[] {
  return terms
    .map((t) => {
      const items = assignments
        .filter((a) => a.term_id === t.id)
        .map((a) => ({ ...a, state: standingState(a, t.ends_on, today) }))
        .sort(
          (a, b) =>
            ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.title.localeCompare(b.title)
        )
      const counts = { finished: 0, excused: 0, waiting: 0, open: 0, unfinished: 0 }
      for (const i of items) counts[i.state] += 1
      return {
        ...t,
        current: t.ends_on >= today,
        items,
        counts,
        cases: cases.filter((c) => c.term_id === t.id),
      }
    })
    .filter((t) => t.items.length > 0 || t.cases.length > 0)
    .sort((a, b) => (a.starts_on < b.starts_on ? 1 : -1))
}

/** "6 finished · 1 excused · 1 not finished": only the parts that are not zero. */
export function standingSummary(counts: Record<StandingState, number>): string {
  const parts: [StandingState, string][] = [
    ['finished', 'finished'],
    ['excused', 'excused'],
    ['waiting', 'waiting for an officer'],
    ['open', 'in progress'],
    ['unfinished', 'not finished'],
  ]
  return parts
    .filter(([k]) => counts[k] > 0)
    .map(([k, label]) => `${counts[k]} ${label}`)
    .join(' · ')
}
