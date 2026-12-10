import { describe, expect, it } from 'vitest'
import { dateInTimeZone } from './dates'

describe('dateInTimeZone', () => {
  // 9:30pm Eastern on Dec 10 is already Dec 11 in UTC.
  const eveningEastern = new Date('2026-12-11T02:30:00Z')

  it('returns the calendar date in the given zone, not the UTC date', () => {
    expect(dateInTimeZone(eveningEastern, 'America/New_York')).toBe('2026-12-10')
    expect(dateInTimeZone(eveningEastern, 'UTC')).toBe('2026-12-11')
  })

  it('formats as YYYY-MM-DD', () => {
    expect(dateInTimeZone(new Date('2026-03-05T15:00:00Z'), 'America/Los_Angeles')).toBe(
      '2026-03-05'
    )
  })
})
