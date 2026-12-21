import { describe, expect, it } from 'vitest'
import {
  bucketChecklist,
  comingUp,
  dueLabel,
  type HomeAssignment,
  nextDeadline,
  rowAction,
  rowDetail,
  sumDollarsToCents,
  summarizeChapter,
} from './home'

const TZ = 'America/New_York'
const TODAY = '2027-02-03' // a Wednesday

function a(
  id: string,
  over: Partial<HomeAssignment['requirement']> & { status?: string; progress?: number } = {}
): HomeAssignment {
  const { status = 'pending', progress = 0, ...req } = over
  return {
    id,
    status,
    progress,
    requirement: {
      id: `r-${id}`,
      title: id,
      kind: 'task',
      due_at: null,
      amount_cents: null,
      quota_target: null,
      quota_unit: null,
      requires_verification: false,
      ...req,
    },
  }
}
const ids = (rows: HomeAssignment[]) => rows.map((r) => r.id)

describe('bucketChecklist', () => {
  it('sorts open items into overdue, this week and later, soonest first', () => {
    const b = bucketChecklist(
      [
        a('later', { due_at: '2027-02-20T17:00:00Z' }),
        a('undated'),
        a('friday', { due_at: '2027-02-05T17:00:00Z' }),
        a('monday', { due_at: '2027-02-01T17:00:00Z' }),
        a('today', { due_at: '2027-02-03T23:00:00Z' }),
        a('older', { due_at: '2027-01-20T17:00:00Z' }),
      ],
      TODAY,
      TZ
    )
    expect(ids(b.overdue)).toEqual(['older', 'monday'])
    expect(ids(b.thisWeek)).toEqual(['today', 'friday'])
    expect(ids(b.later)).toEqual(['later', 'undated'])
  })

  it('includes the sixth day out and excludes the seventh', () => {
    const b = bucketChecklist(
      [a('d6', { due_at: '2027-02-09T17:00:00Z' }), a('d7', { due_at: '2027-02-10T17:00:00Z' })],
      TODAY,
      TZ
    )
    expect(ids(b.thisWeek)).toEqual(['d6'])
    expect(ids(b.later)).toEqual(['d7'])
  })

  it('uses the local date, not UTC — 11pm Eastern on the 3rd is still due today', () => {
    // 2027-02-04T04:00Z is 11pm on 3 Feb in New York
    const b = bucketChecklist(
      [a('late-night', { due_at: '2027-02-04T04:00:00Z' })],
      '2027-02-04',
      TZ
    )
    expect(ids(b.overdue)).toEqual(['late-night'])
  })

  it('counts complete and waived as done and keeps submitted items apart', () => {
    const b = bucketChecklist(
      [
        a('c', { status: 'complete', due_at: '2027-01-01T00:00:00Z' }),
        a('w', { status: 'waived' }),
        a('s', { status: 'submitted', due_at: '2027-01-01T00:00:00Z' }),
        a('p'),
      ],
      TODAY,
      TZ
    )
    expect(b.doneCount).toBe(2)
    expect(b.total).toBe(4)
    expect(ids(b.waiting)).toEqual(['s'])
    expect(b.overdue).toEqual([])
    expect(ids(b.later)).toEqual(['p'])
  })
})

describe('rowAction', () => {
  it('lets a member finish a plain task in one tap', () => {
    expect(rowAction(a('t'))).toEqual({
      type: 'status',
      label: 'Mark done',
      nextStatus: 'complete',
    })
  })
  it('submits, not completes, a task that needs verification', () => {
    expect(rowAction(a('t', { requires_verification: true }))).toEqual({
      type: 'status',
      label: 'Submit',
      nextStatus: 'submitted',
    })
  })
  it('sends quota and payment rows to the requirement page', () => {
    expect(rowAction(a('q', { kind: 'quota' }))).toEqual({ type: 'open', label: 'Log' })
    expect(rowAction(a('p', { kind: 'payment' }))).toEqual({ type: 'open', label: 'Details' })
  })
  it('offers nothing for attendance or for anything no longer pending', () => {
    expect(rowAction(a('m', { kind: 'attendance' }))).toBeNull()
    expect(rowAction(a('s', { status: 'submitted' }))).toBeNull()
    expect(rowAction(a('c', { status: 'complete' }))).toBeNull()
  })
})

describe('rowDetail / dueLabel', () => {
  it('describes each kind', () => {
    expect(rowDetail(a('p', { kind: 'payment', amount_cents: 45000, progress: 20000 }))).toBe(
      '$200.00 of $450.00 paid'
    )
    expect(
      rowDetail(a('q', { kind: 'quota', quota_target: 10, quota_unit: 'hours', progress: 4 }))
    ).toBe('4 of 10 hours')
    expect(rowDetail(a('m', { kind: 'attendance' }))).toBe('An officer checks you in')
    expect(rowDetail(a('s', { status: 'submitted' }))).toBe('Submitted · waiting for an officer')
    expect(rowDetail(a('t', { requires_verification: true }))).toBe('Task · an officer verifies')
  })

  it('words the due date relative to today', () => {
    expect(dueLabel(null, TODAY, TZ)).toBeNull()
    expect(dueLabel('2027-02-01T17:00:00Z', TODAY, TZ)).toBe('Was due Mon, Feb 1')
    expect(dueLabel('2027-02-03T17:00:00Z', TODAY, TZ)).toBe('Due today')
    expect(dueLabel('2027-02-05T17:00:00Z', TODAY, TZ)).toBe('Due Fri, Feb 5')
  })
})

describe('summarizeChapter', () => {
  const req = (id: string, done: number, total: number, due: string | null, active = true) => ({
    id,
    title: id,
    kind: 'task',
    due_at: due,
    is_active: active,
    total_assignments: total,
    completed_assignments: done,
  })

  it('lists requirements with people outstanding, soonest due first, and flags overdue', () => {
    const s = summarizeChapter(
      [
        req('dues', 26, 38, '2027-02-15T17:00:00Z'),
        req('contracts', 31, 38, '2027-02-01T17:00:00Z'),
        req('finished', 5, 5, '2027-02-02T17:00:00Z'),
        req('undated', 1, 4, null),
      ],
      TODAY,
      TZ
    )
    expect(s.behind.map((b) => [b.id, b.remaining, b.overdue])).toEqual([
      ['contracts', 7, true],
      ['dues', 12, false],
      ['undated', 3, false],
    ])
    expect(s.percentComplete).toBe(Math.round((63 / 85) * 100))
  })

  it('ignores archived requirements and ones assigned to nobody', () => {
    const s = summarizeChapter(
      [req('archived', 0, 5, null, false), req('empty', 0, 0, null)],
      TODAY,
      TZ
    )
    expect(s).toEqual({ percentComplete: null, behind: [] })
  })
})

describe('sumDollarsToCents', () => {
  it('adds in whole cents', () => {
    expect(sumDollarsToCents([0.1, 0.2])).toBe(30)
    expect(sumDollarsToCents([118.4, 36.02])).toBe(15442)
    expect(sumDollarsToCents([])).toBe(0)
  })
})

describe('comingUp', () => {
  const buckets = bucketChecklist(
    [
      a('undated'),
      a('later', { due_at: '2027-02-20T17:00:00Z' }),
      a('friday', { due_at: '2027-02-05T17:00:00Z' }),
      a('overdue', { due_at: '2027-02-01T17:00:00Z' }),
      a('submitted', { due_at: '2027-02-04T17:00:00Z', status: 'submitted' }),
    ],
    TODAY,
    TZ
  )
  const polls = [
    { id: 'p-open', title: 'No close date', closes_at: null },
    { id: 'p-thu', title: 'Venue', closes_at: '2027-02-04T17:00:00Z' },
  ]
  const items = comingUp(buckets, polls, TZ)

  it('merges requirements and polls soonest first, undated last', () => {
    expect(items.map((i) => (i.type === 'poll' ? i.poll.id : i.assignment.id))).toEqual([
      'p-thu',
      'friday',
      'later',
      'undated',
      'p-open',
    ])
    expect(items[0].date).toBe('2027-02-04')
    expect(items[3].date).toBeNull()
  })

  it('leaves out overdue and submitted items', () => {
    const idsSeen = items.flatMap((i) => (i.type === 'assignment' ? [i.assignment.id] : []))
    expect(idsSeen).not.toContain('overdue')
    expect(idsSeen).not.toContain('submitted')
  })

  it('uses the local date for a poll closing late at night', () => {
    // 2027-02-05T04:00Z is 11pm on 4 Feb in New York
    const [poll] = comingUp(
      { thisWeek: [], later: [] },
      [{ id: 'p', title: 'p', closes_at: '2027-02-05T04:00:00Z' }],
      TZ
    )
    expect(poll.date).toBe('2027-02-04')
  })
})

describe('nextDeadline', () => {
  it('is the soonest dated requirement, skipping polls', () => {
    const buckets = bucketChecklist(
      [
        a('later', { due_at: '2027-02-20T17:00:00Z' }),
        a('friday', { due_at: '2027-02-05T17:00:00Z' }),
      ],
      TODAY,
      TZ
    )
    const items = comingUp(
      buckets,
      [{ id: 'p', title: 'p', closes_at: '2027-02-04T17:00:00Z' }],
      TZ
    )
    expect(nextDeadline(items)).toMatchObject({ date: '2027-02-05', assignment: { id: 'friday' } })
  })

  it('is null when nothing open has a date', () => {
    const buckets = bucketChecklist([a('undated')], TODAY, TZ)
    expect(nextDeadline(comingUp(buckets, [], TZ))).toBeNull()
  })
})
