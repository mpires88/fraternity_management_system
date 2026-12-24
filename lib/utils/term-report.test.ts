import { describe, expect, it } from 'vitest'
import {
  averagePresent,
  defaultReportTerm,
  dollars,
  loggedByUnit,
  percent,
  type ReportRequirement,
  requirementTotals,
  settledPercent,
} from './term-report'

const req = (over: Partial<ReportRequirement>): ReportRequirement => ({
  id: 'r',
  title: 'Dues',
  kind: 'task',
  quota_unit: null,
  quota_target: null,
  assigned: 10,
  finished: 7,
  excused: 1,
  unfinished: 2,
  logged: 0,
  ...over,
})

describe('percent', () => {
  it('rounds, and is null with nothing to divide by', () => {
    expect(percent(1, 3)).toBe(33)
    expect(percent(0, 0)).toBeNull()
  })
})

describe('requirements', () => {
  it('counts finished and excused as settled', () => {
    expect(settledPercent(req({}))).toBe(80)
  })
  it('adds the columns up', () => {
    expect(requirementTotals([req({}), req({})])).toEqual({
      assigned: 20,
      finished: 14,
      excused: 2,
      unfinished: 4,
    })
  })
  it('sums what was logged per unit, quota requirements only', () => {
    expect(
      loggedByUnit([
        req({ kind: 'quota', quota_unit: 'Hours', logged: 120.5 }),
        req({ kind: 'quota', quota_unit: 'hours', logged: 30 }),
        req({ kind: 'quota', quota_unit: 'interviews', logged: 40 }),
        req({ kind: 'task', logged: 99 }),
      ])
    ).toEqual([
      { unit: 'hours', total: 150.5 },
      { unit: 'interviews', total: 40 },
    ])
  })
})

describe('averagePresent', () => {
  it('averages over the events where attendance was taken', () => {
    expect(averagePresent({ with_attendance: 4, present_total: 130 })).toBe(33)
    expect(averagePresent({ with_attendance: 0, present_total: 0 })).toBeNull()
  })
})

describe('dollars', () => {
  it('formats cents', () => {
    expect(dollars(123450)).toBe('$1,234.50')
  })
})

describe('defaultReportTerm', () => {
  const terms = [
    { id: 'old', starts_on: '2026-02-01', ends_on: '2026-05-31' },
    { id: 'now', starts_on: '2026-09-01', ends_on: '2026-12-31' },
    { id: 'next', starts_on: '2027-02-01', ends_on: '2027-05-31' },
  ]
  it('opens the running term, else the last one started', () => {
    expect(defaultReportTerm(terms, '2026-12-24')?.id).toBe('now')
    expect(defaultReportTerm(terms, '2027-01-10')?.id).toBe('now')
    expect(defaultReportTerm([], '2027-01-10')).toBeNull()
  })
})
