import { describe, expect, it } from 'vitest'
import {
  harderChanges,
  type LockedRules,
  lockedChangeProblem,
  needsLateReason,
} from './requirement-stage'

const base: LockedRules = {
  due_at: '2027-04-01T03:59:59.000Z',
  occurs_at: null,
  amount_cents: 10000,
  quota_target: 10,
  requires_verification: false,
}

describe('harderChanges', () => {
  it('finds nothing when nothing changed', () => {
    expect(harderChanges(base, { ...base })).toEqual([])
  })

  it('allows easier changes', () => {
    expect(
      harderChanges(base, {
        ...base,
        due_at: '2027-05-01T03:59:59.000Z',
        amount_cents: 5000,
        quota_target: 8,
      })
    ).toEqual([])
    expect(
      harderChanges(base, { ...base, due_at: null, amount_cents: null, quota_target: null })
    ).toEqual([])
    expect(
      harderChanges(
        { ...base, requires_verification: true },
        { ...base, requires_verification: false }
      )
    ).toEqual([])
  })

  it('names each harder change', () => {
    expect(harderChanges(base, { ...base, due_at: '2027-03-01T03:59:59.000Z' })).toEqual([
      'an earlier due date',
    ])
    expect(harderChanges(base, { ...base, occurs_at: '2027-03-01T00:00:00.000Z' })).toEqual([
      'an earlier event date',
    ])
    expect(
      harderChanges(base, {
        ...base,
        amount_cents: 12000,
        quota_target: 11,
        requires_verification: true,
      })
    ).toEqual(['a higher amount', 'a higher target', 'officer confirmation switched on'])
  })

  it('treats a newly set date or target as harder', () => {
    const open = { ...base, due_at: null, quota_target: null }
    expect(
      harderChanges(open, { ...open, due_at: '2027-04-01T00:00:00.000Z', quota_target: 1 })
    ).toEqual(['an earlier due date', 'a higher target'])
  })

  it('compares dates as moments, not as text', () => {
    expect(harderChanges(base, { ...base, due_at: '2027-03-31T23:59:59.000-04:00' })).toEqual([])
  })
})

describe('lockedChangeProblem', () => {
  it('is null for an easier or unchanged edit', () => {
    expect(lockedChangeProblem(base, { ...base, quota_target: 5 }, false)).toBeNull()
    expect(lockedChangeProblem(base, { ...base }, true)).toBeNull()
  })

  it('explains a harder edit', () => {
    expect(lockedChangeProblem(base, { ...base, quota_target: 12 }, false)).toBe(
      'This requirement is published: it can be made easier, but making it harder needs approval (a higher target).'
    )
  })

  it('refuses any rule change in a strict program, easier ones included', () => {
    expect(lockedChangeProblem(base, { ...base, quota_target: 5 }, true)).toBe(
      'This is part of a strict program: once published, only its wording can change.'
    )
  })
})

describe('needsLateReason', () => {
  const now = new Date('2027-03-10T15:00:00.000Z')

  it('is false for the first publication and for more on the same day', () => {
    expect(needsLateReason([], now)).toBe(false)
    expect(needsLateReason([null, null], now)).toBe(false)
    expect(needsLateReason(['2027-03-10T01:00:00.000Z'], now)).toBe(false)
  })

  it('is true once something was published on an earlier day', () => {
    expect(needsLateReason([null, '2027-03-09T23:59:00.000Z'], now)).toBe(true)
  })
})
