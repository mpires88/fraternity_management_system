import { describe, expect, it } from 'vitest'
import {
  addDays,
  chapterTimeRangeSuffix,
  dateInTimeZone,
  dualDeadlineText,
  dualTimeText,
  formatDay,
  formatDual,
  formatInZone,
  isoToZonedDate,
  isoToZonedDateTime,
  isValidTimeZone,
  sameWallClock,
  zonedDateTimeToIso,
  zonedDayEndIso,
  zonedDayStartIso,
  zoneShortLabel,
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

const NY = 'America/New_York'
const LA = 'America/Los_Angeles'
const TIME = { hour: 'numeric', minute: '2-digit' } as const

describe('chapter time ↔ instants (explicit zones, any machine)', () => {
  it("the user's example: 7 PM Eastern is 4 PM for a brother in California", () => {
    const iso = zonedDateTimeToIso('2026-12-17T19:00', NY)
    expect(iso).toBe('2026-12-18T00:00:00.000Z')
    expect(formatInZone(iso, LA, TIME)).toBe('4:00 PM')
    expect(formatDual(iso, LA, NY, TIME)).toEqual({ viewer: '4:00 PM', chapter: '7:00 PM ET' })
  })

  it('omits chapter time when the viewer is on the same clock', () => {
    const iso = zonedDateTimeToIso('2026-12-17T19:00', NY)
    expect(formatDual(iso, NY, NY, TIME).chapter).toBeNull()
    expect(sameWallClock(iso, 'America/Detroit', NY)).toBe(true)
  })

  it('uses daylight time in summer', () => {
    expect(zonedDateTimeToIso('2026-07-01T19:00', NY)).toBe('2026-07-01T23:00:00.000Z')
  })

  it('is correct on both sides of the DST changes', () => {
    // Spring forward 2026-03-08 02:00 → 03:00
    expect(zonedDateTimeToIso('2026-03-08T01:30', NY)).toBe('2026-03-08T06:30:00.000Z')
    expect(zonedDateTimeToIso('2026-03-08T03:30', NY)).toBe('2026-03-08T07:30:00.000Z')
    // Skipped 2:30 moves forward to 3:30 EDT, like JS Date
    expect(zonedDateTimeToIso('2026-03-08T02:30', NY)).toBe('2026-03-08T07:30:00.000Z')
    // Fall back 2026-11-01 02:00 → 01:00; a repeated 1:30 takes the first (EDT)
    expect(zonedDateTimeToIso('2026-11-01T01:30', NY)).toBe('2026-11-01T05:30:00.000Z')
    expect(zonedDateTimeToIso('2026-11-01T00:30', NY)).toBe('2026-11-01T04:30:00.000Z')
    expect(zonedDateTimeToIso('2026-11-01T03:00', NY)).toBe('2026-11-01T08:00:00.000Z')
  })

  it('handles a southern-hemisphere zone in its summer', () => {
    expect(zonedDateTimeToIso('2026-01-15T09:00', 'Australia/Sydney')).toBe(
      '2026-01-14T22:00:00.000Z'
    )
  })

  it('maps a deadline date to the end of that chapter day, and a day to its start', () => {
    expect(zonedDayEndIso('2026-12-17', NY)).toBe('2026-12-18T04:59:59.999Z')
    expect(zonedDayStartIso('2026-12-17', NY)).toBe('2026-12-17T05:00:00.000Z')
    expect(zonedDayStartIso('2026-12-17', 'Asia/Tokyo')).toBe('2026-12-16T15:00:00.000Z')
    // A brother in California sees an Eastern end-of-day deadline at 8:59 PM
    expect(formatInZone(zonedDayEndIso('2026-12-17', NY), LA, TIME)).toBe('8:59 PM')
  })

  it('prefills edit forms in the given zone', () => {
    const iso = zonedDateTimeToIso('2026-12-17T19:00', NY)
    expect(isoToZonedDateTime(iso, NY)).toBe('2026-12-17T19:00')
    expect(isoToZonedDateTime(iso, LA)).toBe('2026-12-17T16:00')
    expect(isoToZonedDate(zonedDayEndIso('2026-12-17', NY), NY)).toBe('2026-12-17')
  })

  it('labels and validates zones', () => {
    expect(zoneShortLabel(NY)).toBe('ET')
    expect(zoneShortLabel(LA)).toBe('PT')
    expect(isValidTimeZone(NY)).toBe(true)
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false)
    expect(isValidTimeZone('')).toBe(false)
  })
})

describe('what a reader sees (19.5)', () => {
  const smoker = zonedDateTimeToIso('2026-12-17T19:00', NY)
  const due = zonedDayEndIso('2026-12-17', NY)

  it('shows one time on the chapter clock', () => {
    expect(dualTimeText(smoker, NY, NY)).toBe('Dec 17, 7:00 PM')
    expect(dualTimeText(smoker, 'America/Detroit', NY)).toBe('Dec 17, 7:00 PM')
  })

  it('shows the viewer time, then chapter time, off the chapter clock', () => {
    expect(dualTimeText(smoker, LA, NY)).toBe('Dec 17, 4:00 PM your time (7:00 PM ET)')
    expect(dualTimeText(smoker, LA, NY, { weekday: 'short', month: 'short', day: 'numeric' })).toBe(
      'Thu, Dec 17, 4:00 PM your time (7:00 PM ET)'
    )
  })

  it('repeats the chapter date only when the day differs', () => {
    const late = zonedDateTimeToIso('2026-12-17T01:00', NY)
    expect(dualTimeText(late, LA, NY)).toBe('Dec 16, 10:00 PM your time (Dec 17, 1:00 AM ET)')
  })

  it('shows a date-only deadline as a date at home and a time away', () => {
    expect(dualDeadlineText(due, NY, NY)).toBe('Dec 17')
    expect(dualDeadlineText(due, LA, NY)).toBe('Dec 17, 8:59 PM your time (11:59 PM ET)')
    expect(dualDeadlineText(due, 'Europe/London', NY)).toBe(
      'Dec 18, 4:59 AM your time (Dec 17, 11:59 PM ET)'
    )
  })
})

describe('chapterTimeRangeSuffix', () => {
  const NY = 'America/New_York'
  const LA = 'America/Los_Angeles'
  const start = zonedDateTimeToIso('2026-12-17T19:00', NY)
  const end = zonedDateTimeToIso('2026-12-17T21:00', NY)

  it('adds nothing on the chapter clock', () => {
    expect(chapterTimeRangeSuffix(start, end, NY, NY)).toBe('')
    expect(chapterTimeRangeSuffix(start, end, 'America/Detroit', NY)).toBe('')
  })

  it('gives the chapter range off the chapter clock', () => {
    expect(chapterTimeRangeSuffix(start, end, LA, NY)).toBe(' your time (7:00 PM – 9:00 PM ET)')
    expect(chapterTimeRangeSuffix(start, null, LA, NY)).toBe(' your time (7:00 PM ET)')
  })

  it('names the chapter weekday when the event starts on another day there', () => {
    const late = zonedDateTimeToIso('2026-12-17T01:00', NY) // Wed 10 PM in LA
    expect(chapterTimeRangeSuffix(late, null, LA, NY)).toBe(' your time (Thu 1:00 AM ET)')
  })
})

describe('addDays / formatDay', () => {
  it('adds calendar days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-18', 14)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-01-15', -1)).toBe('2027-01-14')
    expect(addDays('2026-12-18', 0)).toBe('2026-12-18')
  })

  it('formats a bare date without shifting the day', () => {
    expect(formatDay('2027-01-14')).toBe('Jan 14')
    expect(formatDay('2027-01-01')).toBe('Jan 1')
  })
})
