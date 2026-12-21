import { describe, expect, it } from 'vitest'
import {
  buildReadiness,
  excusedReasonLine,
  missingDetail,
  type ReadinessAssignment,
  type ReadinessRequirement,
  readinessLine,
  readinessTotals,
  unfinishedHeadline,
  warningName,
} from './readiness'

const req = (id: string, extra: Partial<ReadinessRequirement> = {}): ReadinessRequirement => ({
  id,
  title: `Req ${id}`,
  kind: 'task',
  due_at: null,
  amount_cents: null,
  quota_target: null,
  quota_unit: null,
  ...extra,
})
const asg = (
  requirement_id: string,
  person: string,
  status: string,
  extra: Partial<ReadinessAssignment> = {}
): ReadinessAssignment => ({
  id: `${requirement_id}-${person}`,
  requirement_id,
  person_id: person,
  person_name: person,
  status,
  progress: 0,
  note: null,
  verified_by_name: null,
  voided_at: null,
  ...extra,
})

const NOW = new Date('2026-12-21T12:00:00Z')

describe('buildReadiness', () => {
  const reqs = [
    req('a'),
    req('b', { kind: 'quota', quota_target: 10, quota_unit: 'interviews' }),
    req('c', { due_at: '2026-12-01T00:00:00Z' }),
  ]

  it('sorts each person into finished, excused and missing', () => {
    const rows = buildReadiness(
      reqs,
      [
        asg('a', 'Alex', 'complete'),
        asg('b', 'Alex', 'pending', { progress: 6 }),
        asg('c', 'Alex', 'waived', { note: 'Abroad', verified_by_name: 'Sam' }),
      ],
      NOW
    )
    expect(rows).toHaveLength(1)
    const [alex] = rows
    expect(alex.finished.map((i) => i.requirement_id)).toEqual(['a'])
    expect(alex.missing[0]).toMatchObject({ requirement_id: 'b', detail: '6 of 10 interviews' })
    expect(alex.excused[0]).toMatchObject({ reason: 'Abroad', excused_by: 'Sam' })
    expect(alex.ready).toBe(false)
    expect(readinessLine(alex)).toBe('1 of 3 finished · 1 excused · 1 missing')
  })

  it('counts excused as ready', () => {
    const [p] = buildReadiness(
      reqs,
      [asg('a', 'Ben', 'complete'), asg('c', 'Ben', 'waived', { note: 'Injury' })],
      NOW
    )
    expect(p.ready).toBe(true)
    expect(readinessLine(p)).toBe('1 of 2 finished · 1 excused')
  })

  it('skips void items, and people left with nothing', () => {
    const rows = buildReadiness(
      reqs,
      [
        asg('a', 'Cal', 'pending', { voided_at: '2026-11-01' }),
        asg('a', 'Dan', 'complete'),
        asg('b', 'Dan', 'pending', { voided_at: '2026-11-01' }),
      ],
      NOW
    )
    expect(rows.map((r) => r.person_name)).toEqual(['Dan'])
    expect(rows[0].total).toBe(1)
    expect(rows[0].ready).toBe(true)
  })

  it('ignores assignments of requirements not in the set', () => {
    expect(buildReadiness(reqs, [asg('zzz', 'Eli', 'pending')], NOW)).toEqual([])
  })

  it('puts the people with the most missing first, then by name', () => {
    const rows = buildReadiness(
      reqs,
      [
        asg('a', 'Zed', 'pending'),
        asg('b', 'Zed', 'pending'),
        asg('a', 'Amy', 'complete'),
        asg('a', 'Bob', 'pending'),
        asg('a', 'Abe', 'pending'),
      ],
      NOW
    )
    expect(rows.map((r) => r.person_name)).toEqual(['Zed', 'Abe', 'Bob', 'Amy'])
    expect(readinessTotals(rows)).toEqual({ people: 4, ready: 1, notReady: 3 })
  })

  it('flags a missing item whose due date has passed', () => {
    const [p] = buildReadiness(reqs, [asg('c', 'Fay', 'pending'), asg('a', 'Fay', 'pending')], NOW)
    expect(p.missing.map((i) => [i.requirement_id, i.overdue])).toEqual([
      ['a', false],
      ['c', true],
    ])
  })
})

describe('missingDetail', () => {
  it('describes each kind', () => {
    expect(
      missingDetail(
        req('p', { kind: 'payment', amount_cents: 45000 }),
        asg('p', 'x', 'pending', { progress: 20000 })
      )
    ).toBe('$200.00 of $450.00 paid')
    expect(
      missingDetail(
        req('r', { kind: 'attendance_rate', quota_target: 75 }),
        asg('r', 'x', 'pending', { progress: 66 })
      )
    ).toBe('66% so far, needs 75%')
    expect(missingDetail(req('t'), asg('t', 'x', 'submitted'))).toBe(
      'Waiting for an officer to confirm'
    )
    expect(missingDetail(req('t'), asg('t', 'x', 'pending'))).toBeNull()
  })
})

describe('warning wording', () => {
  it('counts the items', () => {
    expect(unfinishedHeadline('Alex', 2)).toBe('Alex has 2 unfinished items')
    expect(unfinishedHeadline('Alex', 1)).toBe('Alex has 1 unfinished item')
    expect(unfinishedHeadline('Alex', 0)).toBeNull()
  })
  it('picks the name people use', () => {
    expect(warningName('Alexander Rivera', 'Alex')).toBe('Alex')
    expect(warningName('Alexander Rivera', null)).toBe('Alexander')
    expect(warningName('  ', '')).toBe('This member')
  })
  it('gives the reason for an excuse', () => {
    const base = { requirement_id: 'a', title: 'A', detail: null, overdue: false }
    expect(excusedReasonLine({ ...base, reason: 'Abroad', excused_by: 'Sam' })).toBe(
      'Excused by Sam: Abroad'
    )
    expect(excusedReasonLine({ ...base, reason: null, excused_by: null })).toBe('Excused')
  })
})
