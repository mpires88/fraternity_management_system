import { describe, expect, it } from 'vitest'
import {
  canAskForExcuse,
  excusedLine,
  excuseRequestLine,
  isUsableReason,
  latestExcuseByAssignment,
  type MyExcuseRequest,
} from './requirement-excuses'

const request = (over: Partial<MyExcuseRequest>): MyExcuseRequest => ({
  id: 'r1',
  assignment_id: 'a1',
  status: 'pending',
  reason: 'Studying abroad',
  decision_note: null,
  decided_by_name: null,
  created_at: '2026-12-01T10:00:00Z',
  ...over,
})

describe('isUsableReason', () => {
  it('rejects empty and whitespace-only reasons', () => {
    expect(isUsableReason('')).toBe(false)
    expect(isUsableReason('   ')).toBe(false)
    expect(isUsableReason(' a ')).toBe(false)
  })
  it('accepts a short real reason and rejects an overlong one', () => {
    expect(isUsableReason('Ill')).toBe(true)
    expect(isUsableReason('x'.repeat(1001))).toBe(false)
  })
})

describe('latestExcuseByAssignment', () => {
  it('keeps the newest request for each assignment', () => {
    const latest = latestExcuseByAssignment([
      request({ id: 'old', status: 'declined', created_at: '2026-11-01T10:00:00Z' }),
      request({ id: 'new', created_at: '2026-12-05T10:00:00Z' }),
      request({ id: 'other', assignment_id: 'a2' }),
    ])
    expect(latest.a1.id).toBe('new')
    expect(latest.a2.id).toBe('other')
  })
})

describe('canAskForExcuse', () => {
  it('allows asking on an open requirement with nothing waiting', () => {
    expect(canAskForExcuse('pending', undefined)).toBe(true)
    expect(canAskForExcuse('submitted', request({ status: 'declined' }))).toBe(true)
    expect(canAskForExcuse('in_progress', request({ status: 'withdrawn' }))).toBe(true)
  })
  it('blocks a second request while one is waiting', () => {
    expect(canAskForExcuse('pending', request({ status: 'pending' }))).toBe(false)
  })
  it('blocks asking once the requirement is done or already excused', () => {
    expect(canAskForExcuse('complete', undefined)).toBe(false)
    expect(canAskForExcuse('waived', undefined)).toBe(false)
  })
})

describe('excusedLine', () => {
  it('says who and why', () => {
    expect(excusedLine('Ben Ortiz', 'Studying abroad')).toBe(
      'Excused by Ben Ortiz: Studying abroad'
    )
  })
  it('copes with a missing name or reason on older rows', () => {
    expect(excusedLine(null, 'Medical')).toBe('Excused: Medical')
    expect(excusedLine('Ben Ortiz', null)).toBe('Excused by Ben Ortiz')
    expect(excusedLine(null, '  ')).toBe('Excused')
  })
})

describe('excuseRequestLine', () => {
  it('tells the member a request is waiting', () => {
    expect(excuseRequestLine(request({}))).toBe('You asked to be excused. Waiting for an answer.')
  })
  it('tells the member who declined and why', () => {
    expect(
      excuseRequestLine(
        request({ status: 'declined', decided_by_name: 'Ben Ortiz', decision_note: 'Make it up' })
      )
    ).toBe('Your request to be excused was declined by Ben Ortiz: Make it up')
    expect(excuseRequestLine(request({ status: 'declined' }))).toBe(
      'Your request to be excused was declined.'
    )
  })
  it('says nothing for granted, withdrawn or no request', () => {
    expect(excuseRequestLine(undefined)).toBeNull()
    expect(excuseRequestLine(request({ status: 'granted' }))).toBeNull()
    expect(excuseRequestLine(request({ status: 'withdrawn' }))).toBeNull()
  })
})
