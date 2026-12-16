import { describe, expect, it } from 'vitest'
import {
  dateInTimeZone,
  isoToLocalDate,
  isoToLocalDateTime,
  localDateTimeToIso,
  localDayEndIso,
  localDayStartIso,
} from './dates'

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

// These read the result back with LOCAL getters, so they hold in any zone the
// suite runs in (UTC on CI, Eastern on the dev machine).
describe('form inputs → timestamptz', () => {
  it('reads a datetime-local value as local wall-clock time', () => {
    const d = new Date(localDateTimeToIso('2026-12-17T19:00'))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([
      2026, 11, 17, 19, 0,
    ])
  })

  it('emits an absolute ISO instant the server can store', () => {
    expect(localDateTimeToIso('2026-12-17T19:00')).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    )
  })

  it('round-trips through the edit-form prefill', () => {
    expect(isoToLocalDateTime(localDateTimeToIso('2026-03-08T02:30'))).toMatch(
      /^2026-03-08T0[23]:30$/
    ) // DST gap may move it
    expect(isoToLocalDateTime(localDateTimeToIso('2026-12-17T07:05'))).toBe('2026-12-17T07:05')
  })

  it('maps a date to the start and end of that local day', () => {
    const start = new Date(localDayStartIso('2026-12-17'))
    const end = new Date(localDayEndIso('2026-12-17'))
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([17, 0, 0])
    expect([end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds()]).toEqual([
      17, 23, 59, 59,
    ])
    expect(isoToLocalDate(localDayStartIso('2026-12-17'))).toBe('2026-12-17')
    expect(isoToLocalDate(localDayEndIso('2026-12-17'))).toBe('2026-12-17')
  })

  it('rejects malformed input instead of guessing', () => {
    expect(() => localDateTimeToIso('2026-12-17')).toThrow()
    expect(() => localDayEndIso('12/17/2026')).toThrow()
  })
})
