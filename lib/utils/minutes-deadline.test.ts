import { describe, expect, it } from 'vitest'
import { deadlineNotice, type MinutesDeadline, minutesReminderTitle } from './minutes-deadline'

const d = (over: Partial<MinutesDeadline> = {}): MinutesDeadline => ({
  due_at: '2026-03-06T23:00:00Z',
  passed_on: false,
  presiding: ['Alex Rivera'],
  i_preside: false,
  ...over,
})
const day = () => 'Fri, Mar 6'

describe('deadlineNotice', () => {
  it('has no date without a deadline', () => {
    expect(deadlineNotice(null, day).title).toBe('Publish when the minutes are ready')
    expect(deadlineNotice(d({ due_at: null }), day).late).toBe(false)
  })
  it('names the date before it passes', () => {
    expect(deadlineNotice(d(), day)).toMatchObject({ title: 'Publish by Fri, Mar 6', late: false })
  })
  it('says who has the draft once it passes', () => {
    const n = deadlineNotice(d({ passed_on: true }), day)
    expect(n.late).toBe(true)
    expect(n.body).toContain('Alex Rivera')
    expect(deadlineNotice(d({ passed_on: true, i_preside: true }), day).body).toContain('yours')
    expect(deadlineNotice(d({ passed_on: true, presiding: [] }), day).body).toContain(
      'no presiding officer'
    )
  })
})

describe('minutesReminderTitle', () => {
  it('has a line for every kind', () => {
    for (const kind of ['due_soon', 'passed_on', 'told', 'overdue'] as const) {
      expect(minutesReminderTitle(kind, 'Chapter meeting')).toContain('"Chapter meeting"')
    }
  })
})
