import { describe, expect, it } from 'vitest'
import { fixTarget } from './issue-urgency'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)

describe('fixTarget', () => {
  it('gives a high priority issue three days', () => {
    const t = fixTarget('high', at(2026, 12, 16), at(2026, 12, 18))
    expect(t?.fixBy).toEqual(new Date(2026, 11, 19))
    expect(t?.daysLate).toBe(0)
  })

  it('is not late on the target day itself', () => {
    expect(fixTarget('high', at(2026, 12, 16, 23), at(2026, 12, 19, 23))?.daysLate).toBe(0)
  })

  it('counts whole days late after the target day', () => {
    expect(fixTarget('high', at(2026, 12, 16), at(2026, 12, 22, 1))?.daysLate).toBe(3)
  })

  it('expects an emergency the same day', () => {
    expect(fixTarget('emergency', at(2026, 12, 19), at(2026, 12, 19, 23))?.daysLate).toBe(0)
    expect(fixTarget('emergency', at(2026, 12, 19), at(2026, 12, 20, 1))?.daysLate).toBe(1)
  })

  it('gives medium two weeks and low sixty days, across a year end', () => {
    expect(fixTarget('medium', at(2026, 12, 25), at(2026, 12, 25))?.fixBy).toEqual(
      new Date(2027, 0, 8)
    )
    expect(fixTarget('low', at(2026, 12, 12), at(2026, 12, 12))?.fixBy).toEqual(
      new Date(2027, 1, 10)
    )
  })

  it('returns null for an unknown priority or a bad date', () => {
    expect(fixTarget('urgent', at(2026, 12, 1))).toBeNull()
    expect(fixTarget('high', 'not a date')).toBeNull()
  })
})
