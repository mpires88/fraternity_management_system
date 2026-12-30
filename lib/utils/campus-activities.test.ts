import { describe, expect, it } from 'vitest'
import {
  activityProblem,
  activityRange,
  isLeadership,
  monthDate,
  monthParts,
  sortActivities,
} from './campus-activities'

describe('activityRange', () => {
  it('shows months, "now" when still involved, and one month alone', () => {
    expect(activityRange({ started_on: '2024-09-01', ended_on: '2026-05-01' })).toBe(
      'Sep 2024 – May 2026'
    )
    expect(activityRange({ started_on: '2025-09-01', ended_on: null })).toBe('Sep 2025 – now')
    expect(activityRange({ started_on: '2025-03-01', ended_on: '2025-03-01' })).toBe('Mar 2025')
  })
})

describe('month helpers', () => {
  it('round-trip a month and year', () => {
    expect(monthDate(2024, 9)).toBe('2024-09-01')
    expect(monthParts('2024-09-01')).toEqual({ year: 2024, month: 9 })
  })
})

describe('isLeadership', () => {
  it('is true only with a position', () => {
    expect(isLeadership({ role: 'President' })).toBe(true)
    expect(isLeadership({ role: null })).toBe(false)
    expect(isLeadership({ role: ' ' })).toBe(false)
  })
})

describe('sortActivities', () => {
  it('puts current first, then the most recently ended', () => {
    const list = [
      { id: 'old', started_on: '2022-09-01', ended_on: '2023-05-01' },
      { id: 'now-early', started_on: '2024-01-01', ended_on: null },
      { id: 'recent', started_on: '2023-09-01', ended_on: '2025-05-01' },
      { id: 'now-late', started_on: '2025-09-01', ended_on: null },
    ]
    expect(sortActivities(list).map((a) => a.id)).toEqual([
      'now-late',
      'now-early',
      'recent',
      'old',
    ])
  })
})

describe('activityProblem', () => {
  const ok = { organization: 'Chess Club', started_on: '2024-09-01', ended_on: null }
  it('accepts a sound entry', () => {
    expect(activityProblem(ok, '2026-12-24')).toBeNull()
    expect(activityProblem({ ...ok, ended_on: '2026-12-01' }, '2026-12-24')).toBeNull()
  })
  it('names what is wrong', () => {
    expect(activityProblem({ ...ok, organization: ' ' }, '2026-12-24')).toMatch(/organization/)
    expect(activityProblem({ ...ok, started_on: '2027-01-01' }, '2026-12-24')).toMatch(/start/)
    expect(activityProblem({ ...ok, ended_on: '2024-08-01' }, '2026-12-24')).toMatch(/before/)
    expect(activityProblem({ ...ok, ended_on: '2027-01-01' }, '2026-12-24')).toMatch(/future/)
  })
})
