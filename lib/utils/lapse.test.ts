import { describe, expect, it } from 'vitest'
import {
  blocksChanges,
  changesBlockedMessage,
  lapseBanner,
  lockedExplanation,
  NO_LAPSE,
  openWhileLocked,
  parseLapse,
} from './lapse'

describe('parseLapse', () => {
  it('reads a stage and its dates', () => {
    expect(
      parseLapse({
        stage: 'read_only',
        past_due_since: '2027-03-01',
        read_only_on: '2027-03-15',
        locks_on: '2027-04-15',
      })
    ).toEqual({
      stage: 'read_only',
      reason: 'overdue',
      past_due_since: '2027-03-01',
      read_only_on: '2027-03-15',
      locks_on: '2027-04-15',
    })
  })
  it('treats anything unexpected as no lapse', () => {
    expect(parseLapse(null)).toBe(NO_LAPSE)
    expect(parseLapse('locked')).toBe(NO_LAPSE)
    expect(parseLapse({ stage: 'frozen' })).toBe(NO_LAPSE)
    expect(parseLapse({ stage: 'ok' })).toBe(NO_LAPSE)
  })
})

describe('blocksChanges', () => {
  it('blocks from read-only on', () => {
    expect(blocksChanges('ok')).toBe(false)
    expect(blocksChanges('warning')).toBe(false)
    expect(blocksChanges('read_only')).toBe(true)
    expect(blocksChanges('locked')).toBe(true)
  })
})

describe('openWhileLocked', () => {
  it('keeps Issues open for everyone', () => {
    expect(openWhileLocked('issues', false)).toBe(true)
    expect(openWhileLocked('issues/abc', false)).toBe(true)
  })
  it('keeps Settings open for admins only', () => {
    expect(openWhileLocked('admin', true)).toBe(true)
    expect(openWhileLocked('admin', false)).toBe(false)
  })
  it('closes everything else', () => {
    expect(openWhileLocked('', true)).toBe(false)
    expect(openWhileLocked('dashboard', true)).toBe(false)
    expect(openWhileLocked('members/1', false)).toBe(false)
    expect(openWhileLocked('issues-archive', false)).toBe(false)
  })
})

describe('lapseBanner', () => {
  const dates = { readOnlyOn: 'March 15', locksOn: 'April 15' }
  const at = (stage: 'warning' | 'read_only' | 'locked') => ({ ...NO_LAPSE, stage })
  it('warns admins only', () => {
    expect(lapseBanner(at('warning'), true, dates)).toBe(
      'A subscription payment is overdue. From March 15 nothing can be added or changed. Update billing in Settings, under Subscription.'
    )
    expect(lapseBanner(at('warning'), false, dates)).toBeNull()
  })
  it('tells everyone when the group is read-only', () => {
    expect(lapseBanner(at('read_only'), false, dates)).toBe(
      'A subscription payment is overdue, so nothing can be added or changed. From April 15 this group is locked. An admin of this group needs to update billing.'
    )
  })
  it('says nothing when all is well', () => {
    expect(lapseBanner(NO_LAPSE, true, dates)).toBeNull()
  })
})

describe('a cancelled subscription', () => {
  it('reads as locked with its reason', () => {
    expect(parseLapse({ stage: 'locked', reason: 'cancelled' })).toMatchObject({
      stage: 'locked',
      reason: 'cancelled',
    })
  })
  it('tells admins when the paid period ends', () => {
    const lapse = { ...NO_LAPSE, stage: 'warning' as const, reason: 'cancelled' as const }
    expect(lapseBanner(lapse, true, { readOnlyOn: null, locksOn: 'May 1' })).toBe(
      'The subscription was cancelled. From May 1 this group is locked.'
    )
    expect(lapseBanner(lapse, false, { readOnlyOn: null, locksOn: 'May 1' })).toBeNull()
  })
  it('does not tell anyone to update billing', () => {
    const lapse = { ...NO_LAPSE, stage: 'locked' as const, reason: 'cancelled' as const }
    expect(lapseBanner(lapse, true, { readOnlyOn: null, locksOn: null })).toBe(
      'This group is locked because its subscription was cancelled.'
    )
    expect(lockedExplanation('cancelled', true, 'Chapter Portal')).toMatch(
      /Get in touch with Chapter Portal/
    )
    expect(changesBlockedMessage('cancelled')).not.toMatch(/billing/)
  })
})
