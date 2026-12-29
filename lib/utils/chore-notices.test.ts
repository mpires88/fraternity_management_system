import { describe, expect, it } from 'vitest'
import {
  type ChoreTimerRow,
  choreTimerNotices,
  choreTimerTitle,
  swapAnswerTitles,
  withReason,
} from './chore-notices'

const NY = 'America/New_York'
const row = (o: Partial<ChoreTimerRow>): ChoreTimerRow => ({
  kind: 'open',
  group_id: 'g',
  person_id: 'p',
  turn_id: 't',
  chore_name: 'Trash',
  opens_at: '2027-02-15T23:00:00Z',
  due_at: '2027-02-16T05:00:00Z',
  closes_at: '2027-02-16T12:00:00Z',
  ...o,
})

describe('chore timer titles', () => {
  it('writes times in the chapter zone', () => {
    expect(choreTimerTitle(row({}), NY)).toBe('Trash is open now. Finish by 12:00 AM.')
    expect(choreTimerTitle(row({ kind: 'coming' }), NY)).toBe(
      'Your chore: Trash, Mon 6:00 PM to 12:00 AM'
    )
    expect(choreTimerTitle(row({ kind: 'coming', opens_at: null }), NY)).toBe(
      'Your chore: Trash, due Tue 12:00 AM'
    )
    expect(choreTimerTitle(row({ opens_at: null }), NY)).toBe('Trash is due by 12:00 AM')
    expect(choreTimerTitle(row({ kind: 'missed' }), NY)).toBe('You missed Trash')
    expect(choreTimerTitle(row({ kind: 'grabs' }), NY)).toBe(
      'Trash is up for grabs until Tue 7:00 AM'
    )
  })

  it('rolls several offers into one notice per person, and never names anyone', () => {
    const notices = choreTimerNotices(
      [
        row({ kind: 'grabs', person_id: 'a' }),
        row({ kind: 'grabs', person_id: 'a', turn_id: 't2', chore_name: 'Kitchen' }),
        row({ kind: 'grabs', person_id: 'b' }),
        row({ kind: 'missed', person_id: 'c' }),
      ],
      () => NY
    )
    expect(notices).toHaveLength(3)
    expect(notices.find((n) => n.person_id === 'a')?.title).toBe('2 chores are up for grabs')
    expect(notices.find((n) => n.person_id === 'b')?.title).toMatch(/^Trash is up for grabs/)
  })
})

describe('notice wording', () => {
  it('adds a reason and keeps it short', () => {
    expect(withReason('Sent back', ' mop it ')).toBe('Sent back: mop it')
    expect(withReason('Sent back', '')).toBe('Sent back')
    expect(withReason('x', 'a'.repeat(300)).length).toBeLessThan(125)
  })

  it('tells the right people when a swap is answered', () => {
    const s = { chore_name: 'Kitchen', from_name: 'Ann', to_name: 'Bo' }
    expect(swapAnswerTitles('declined', s).managers).toBeNull()
    expect(swapAnswerTitles('accepted', s).managers).toBe(
      'A swap of Kitchen is waiting for your OK'
    )
    expect(swapAnswerTitles('done', s).managers).toBe('Ann and Bo swapped Kitchen turns')
    expect(swapAnswerTitles('done', s).asker).toMatch(/switched/)
  })
})
