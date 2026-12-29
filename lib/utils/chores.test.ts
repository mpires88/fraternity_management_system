import { describe, expect, it } from 'vitest'
import {
  canMarkDone,
  canUndo,
  checklistFromText,
  claimTimeText,
  dollarsToCents,
  formatDollars,
  formatPoints,
  missLine,
  offerView,
  pointsToTenths,
  rewardAllowed,
  rewardLine,
  tallyLine,
  turnView,
} from './chores'

const now = new Date('2027-02-15T22:00:00Z')
const base = {
  status: 'todo' as const,
  opens_at: null,
  due_at: '2027-02-16T05:00:00Z',
  excused_at: null,
}

describe('turnView', () => {
  it('is to do before the deadline', () => {
    expect(turnView(base, now)).toBe('todo')
  })
  it('is locked until a window opens', () => {
    expect(turnView({ ...base, opens_at: '2027-02-15T23:00:00Z' }, now)).toBe('locked')
    expect(turnView({ ...base, opens_at: '2027-02-15T21:00:00Z' }, now)).toBe('todo')
  })
  it('is overdue once the deadline has passed', () => {
    expect(turnView({ ...base, due_at: '2027-02-15T21:00:00Z' }, now)).toBe('overdue')
  })
  it('shows an excused miss as excused', () => {
    expect(turnView({ ...base, status: 'missed' }, now)).toBe('missed')
    expect(turnView({ ...base, status: 'missed', excused_at: '2027-02-16T00:00:00Z' }, now)).toBe(
      'excused'
    )
  })
  it('passes the other statuses through', () => {
    expect(turnView({ ...base, status: 'waiting' }, now)).toBe('waiting')
    expect(turnView({ ...base, status: 'sent_back' }, now)).toBe('sent_back')
  })
})

describe('what the person can do', () => {
  it('can mark done when open, late or sent back, not when locked or missed', () => {
    expect(canMarkDone(base, now)).toBe(true)
    expect(canMarkDone({ ...base, due_at: '2027-02-15T21:00:00Z' }, now)).toBe(true)
    expect(canMarkDone({ ...base, status: 'sent_back' }, now)).toBe(true)
    expect(canMarkDone({ ...base, opens_at: '2027-02-15T23:00:00Z' }, now)).toBe(false)
    expect(canMarkDone({ ...base, status: 'missed' }, now)).toBe(false)
  })
  it('can undo until checked, or until it closes when there is no check', () => {
    const closes = '2027-02-16T12:00:00Z'
    expect(canUndo({ status: 'waiting', checked_at: null, closes_at: closes }, now)).toBe(true)
    expect(canUndo({ status: 'done', checked_at: null, closes_at: closes }, now)).toBe(true)
    expect(
      canUndo({ status: 'done', checked_at: '2027-02-15T21:30:00Z', closes_at: closes }, now)
    ).toBe(false)
    expect(
      canUndo({ status: 'done', checked_at: null, closes_at: '2027-02-15T21:00:00Z' }, now)
    ).toBe(false)
  })
})

describe('money and points', () => {
  const amounts = { penalty_cents: 1000, reward_cents: 500, penalty_tenths: 10, reward_tenths: 5 }
  it('formats dollars and points', () => {
    expect(formatDollars(1000)).toBe('$10')
    expect(formatDollars(1050)).toBe('$10.50')
    expect(formatPoints(10)).toBe('1 point')
    expect(formatPoints(5)).toBe('0.5 point')
    expect(formatPoints(25)).toBe('2.5 points')
  })
  it('names the consequence in the house unit only', () => {
    expect(missLine(amounts, 'fines')).toBe('A $10 fine')
    expect(missLine(amounts, 'points')).toBe('You lose 1 point')
    expect(missLine(amounts, 'none')).toBeNull()
    expect(missLine({ ...amounts, penalty_cents: 0 }, 'fines')).toBeNull()
  })
  it('writes the running tally', () => {
    expect(tallyLine({ cents: -2000, tenths: -20 }, 'fines')).toBe('−$20')
    expect(tallyLine({ cents: -2000, tenths: -15 }, 'points')).toBe('−1.5 points')
    expect(tallyLine({ cents: 0, tenths: 0 }, 'fines')).toBe('Even')
    expect(tallyLine({ cents: -2000, tenths: -20 }, 'none')).toBeNull()
  })
  it('reads amounts typed by hand without float sums', () => {
    expect(dollarsToCents('10')).toBe(1000)
    expect(dollarsToCents('$10.50')).toBe(1050)
    expect(dollarsToCents('0.29')).toBe(29)
    expect(dollarsToCents('')).toBe(0)
    expect(dollarsToCents('ten')).toBeNull()
    expect(pointsToTenths('0.5')).toBe(5)
    expect(pointsToTenths('1')).toBe(10)
    expect(pointsToTenths('0.25')).toBeNull()
  })
  it('keeps the reward below the penalty', () => {
    expect(rewardAllowed(1000, 500)).toBe(true)
    expect(rewardAllowed(1000, 0)).toBe(true)
    expect(rewardAllowed(1000, 1000)).toBe(false)
    expect(rewardAllowed(0, 500)).toBe(false)
  })
})

describe('checklistFromText', () => {
  it('takes one line each and drops blanks', () => {
    expect(checklistFromText(' Counters wiped \n\nFloor swept\n')).toEqual([
      'Counters wiped',
      'Floor swept',
    ])
  })
})

describe('a missed chore and the group', () => {
  const closes = '2027-02-16T12:00:00Z'
  const pickup = {
    id: 'k',
    person_name: 'Dev Patel',
    status: 'claimed' as const,
    expires_at: '2027-02-15T22:30:00Z',
    done_at: null,
    done_note: null,
    photo_path: null,
  }
  const on = { open_missed: true }
  it('is open until it closes for good', () => {
    expect(offerView({ status: 'missed', closes_at: closes, pickup: null }, on, now)).toBe('open')
    expect(
      offerView({ status: 'missed', closes_at: '2027-02-15T21:00:00Z', pickup: null }, on, now)
    ).toBe('closed')
  })
  it('is not offered when the house does not open missed chores, or the turn is not a miss', () => {
    expect(
      offerView({ status: 'missed', closes_at: closes, pickup: null }, { open_missed: false }, now)
    ).toBeNull()
    expect(offerView({ status: 'todo', closes_at: closes, pickup: null }, on, now)).toBeNull()
  })
  it('follows the claim', () => {
    expect(offerView({ status: 'missed', closes_at: closes, pickup }, on, now)).toBe('taken')
    expect(
      offerView(
        {
          status: 'missed',
          closes_at: closes,
          pickup: { ...pickup, expires_at: '2027-02-15T21:59:00Z' },
        },
        on,
        now
      )
    ).toBe('open')
    expect(
      offerView(
        { status: 'missed', closes_at: closes, pickup: { ...pickup, status: 'waiting' } },
        on,
        now
      )
    ).toBe('waiting')
    expect(
      offerView(
        { status: 'missed', closes_at: closes, pickup: { ...pickup, status: 'done' } },
        { open_missed: false },
        now
      )
    ).toBe('picked_up')
  })
  it('words the reward and the time allowed', () => {
    expect(rewardLine({ reward_cents: 500, reward_tenths: 5 }, 'fines')).toBe('$5')
    expect(rewardLine({ reward_cents: 500, reward_tenths: 5 }, 'points')).toBe('0.5 point')
    expect(rewardLine({ reward_cents: 500, reward_tenths: 5 }, 'none')).toBeNull()
    expect(claimTimeText(60)).toBe('1 hour')
    expect(claimTimeText(30)).toBe('30 minutes')
    expect(claimTimeText(120)).toBe('2 hours')
  })
})
