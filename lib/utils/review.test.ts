import { describe, expect, it } from 'vitest'
import {
  closedReason,
  type DecisionForm,
  decisionProblem,
  decisionSummary,
  excuseLine,
  itemProgress,
  itemState,
  overdueDays,
  overdueLabel,
  type ReviewCase,
  type ReviewDecision,
  type ReviewItem,
  splitCases,
  unfinishedCount,
} from './review'

const NOW = new Date('2026-12-21T12:00:00Z')

const item = (extra: Partial<ReviewItem> = {}): ReviewItem => ({
  assignment_id: 'a',
  requirement_id: 'r',
  title: 'Item',
  kind: 'task',
  due_at: '2026-12-01T12:00:00Z',
  amount_cents: null,
  quota_target: null,
  quota_unit: null,
  status: 'pending',
  progress: 0,
  note: null,
  voided: false,
  is_follow_up: false,
  referred_at: '2026-12-08T12:00:00Z',
  excuse: null,
  ...extra,
})
const decision = (extra: Partial<ReviewDecision> = {}): ReviewDecision => ({
  id: 'd',
  decision: 'no_action',
  note: 'ok',
  decided_by_name: 'Sam',
  decided_at: '2026-12-10T12:00:00Z',
  new_due_at: null,
  follow_up_title: null,
  status_name: null,
  ...extra,
})
const kase = (id: string, extra: Partial<ReviewCase> = {}): ReviewCase => ({
  id,
  person_id: id,
  person_name: id,
  term_id: 't',
  status: 'open',
  opened_at: '2026-12-08T12:00:00Z',
  waiting_until: null,
  closed_at: null,
  items: [item()],
  decisions: [],
  ...extra,
})

describe('items', () => {
  it('knows the state of an item', () => {
    expect(itemState(item())).toBe('unfinished')
    expect(itemState(item({ status: 'submitted' }))).toBe('unfinished')
    expect(itemState(item({ status: 'complete' }))).toBe('finished')
    expect(itemState(item({ status: 'waived' }))).toBe('excused')
    expect(itemState(item({ voided: true }))).toBe('void')
    expect(unfinishedCount({ items: [item(), item({ status: 'complete' })] })).toBe(1)
  })
  it('says how overdue', () => {
    expect(overdueDays('2026-12-01T12:00:00Z', NOW)).toBe(20)
    expect(overdueLabel('2026-12-01T12:00:00Z', NOW)).toBe('20 days overdue')
    expect(overdueLabel('2026-12-20T11:00:00Z', NOW)).toBe('1 day overdue')
    expect(overdueLabel('2026-12-21T09:00:00Z', NOW)).toBe('Due today')
    expect(overdueLabel('2026-12-25T09:00:00Z', NOW)).toBeNull()
    expect(overdueLabel(null, NOW)).toBeNull()
  })
  it('says how far along', () => {
    expect(
      itemProgress(item({ kind: 'quota', quota_target: 10, quota_unit: 'hours', progress: 6 }))
    ).toBe('6 of 10 hours')
    expect(itemProgress(item({ kind: 'payment', amount_cents: 2500, progress: 1000 }))).toBe(
      '$10.00 of $25.00 paid'
    )
    expect(itemProgress(item())).toBeNull()
  })
  it('shows any excuse', () => {
    const base = { reason: 'Abroad', decision_note: null, created_at: '' }
    expect(excuseLine(null)).toBeNull()
    expect(excuseLine({ ...base, status: 'pending' })).toBe('Asked to be excused: Abroad')
    expect(excuseLine({ ...base, status: 'declined', decision_note: 'Make it up' })).toBe(
      'Excuse declined (Make it up). They wrote: Abroad'
    )
  })
})

describe('cases', () => {
  it('splits and orders them', () => {
    const s = splitCases([
      kase('new', { opened_at: '2026-12-15T00:00:00Z' }),
      kase('old', { opened_at: '2026-12-01T00:00:00Z' }),
      kase('late', { status: 'waiting', waiting_until: '2027-01-10T00:00:00Z' }),
      kase('soon', { status: 'waiting', waiting_until: '2026-12-25T00:00:00Z' }),
      kase('done', { status: 'closed', closed_at: '2026-12-12T00:00:00Z' }),
    ])
    expect(s.open.map((c) => c.id)).toEqual(['old', 'new'])
    expect(s.waiting.map((c) => c.id)).toEqual(['soon', 'late'])
    expect(s.closed.map((c) => c.id)).toEqual(['done'])
  })
  it('summarises a decision', () => {
    expect(decisionSummary(decision())).toBe('No action')
    expect(decisionSummary(decision({ decision: 'follow_up', follow_up_title: 'Late fine' }))).toBe(
      'Follow-up: Late fine'
    )
    expect(decisionSummary(decision({ decision: 'status_change', status_name: 'Suspended' }))).toBe(
      'Status changed to Suspended'
    )
  })
  it('says why a case is closed', () => {
    expect(
      closedReason(
        kase('a', {
          status: 'closed',
          closed_at: '2026-12-12T00:00:00Z',
          items: [item({ status: 'complete' })],
        })
      )
    ).toBe('Closed: nothing left unfinished')
    expect(
      closedReason(
        kase('b', { status: 'closed', closed_at: '2026-12-10T12:00:00Z', decisions: [decision()] })
      )
    ).toBe('Closed: No action')
    expect(
      closedReason(
        kase('c', {
          status: 'closed',
          closed_at: '2026-12-20T00:00:00Z',
          items: [item({ status: 'complete' })],
          decisions: [decision({ decision: 'new_deadline' })],
        })
      )
    ).toBe('Closed: nothing left unfinished')
  })
})

describe('decisionProblem', () => {
  const form = (extra: Partial<DecisionForm> = {}): DecisionForm => ({
    decision: 'no_action',
    note: 'Paid in cash',
    dueDate: '',
    followUpKind: 'payment',
    followUpTitle: '',
    followUpDollars: '',
    statusId: '',
    ...extra,
  })
  const today = '2026-12-21'
  it('needs a note', () => {
    expect(decisionProblem(form({ note: ' ' }), today)).toMatch(/note/)
    expect(decisionProblem(form(), today)).toBeNull()
  })
  it('needs a later date for a deadline', () => {
    expect(decisionProblem(form({ decision: 'new_deadline' }), today)).toMatch(/date/)
    expect(decisionProblem(form({ decision: 'new_deadline', dueDate: today }), today)).toMatch(
      /after today/
    )
    expect(
      decisionProblem(form({ decision: 'new_deadline', dueDate: '2026-12-28' }), today)
    ).toBeNull()
  })
  it('needs a title and an amount for a fine', () => {
    const f = form({ decision: 'follow_up', dueDate: '2026-12-28' })
    expect(decisionProblem(f, today)).toMatch(/title/)
    expect(decisionProblem({ ...f, followUpTitle: 'Late fine' }, today)).toMatch(/amount/)
    expect(
      decisionProblem({ ...f, followUpTitle: 'Late fine', followUpDollars: '25' }, today)
    ).toBeNull()
    expect(
      decisionProblem({ ...f, followUpTitle: 'Clean the kitchen', followUpKind: 'task' }, today)
    ).toBeNull()
  })
  it('needs a status for a status change', () => {
    expect(decisionProblem(form({ decision: 'status_change' }), today)).toMatch(/status/)
    expect(decisionProblem(form({ decision: 'status_change', statusId: 's' }), today)).toBeNull()
  })
})
