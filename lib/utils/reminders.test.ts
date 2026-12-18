import { describe, expect, it } from 'vitest'
import { zonedDayEndIso } from './dates'
import { dueReminderTitle, recipientTimeZone } from './reminders'

const NY = 'America/New_York'
const LA = 'America/Los_Angeles'

describe('reminder text in the recipient zone (19.6)', () => {
  const due = zonedDayEndIso('2026-12-17', NY)
  const before = new Date('2026-12-15T12:00:00Z')
  const after = new Date('2026-12-18T12:00:00Z')

  it('uses the personal zone, else the chapter zone', () => {
    expect(recipientTimeZone(LA, NY)).toBe(LA)
    expect(recipientTimeZone(null, NY)).toBe(NY)
    expect(recipientTimeZone('Mars/Base', NY)).toBe(NY)
  })

  it('gives the chapter date to someone on the chapter clock', () => {
    expect(dueReminderTitle('Dues', due, before, NY, NY)).toBe('Due soon: "Dues" is due Dec 17')
    expect(dueReminderTitle('Dues', due, after, NY, NY)).toBe('Overdue: "Dues" was due Dec 17')
  })

  it('gives their own time, with chapter time, to someone elsewhere', () => {
    expect(dueReminderTitle('Dues', due, before, LA, NY)).toBe(
      'Due soon: "Dues" is due Dec 17, 8:59 PM your time (11:59 PM ET)'
    )
  })
})
