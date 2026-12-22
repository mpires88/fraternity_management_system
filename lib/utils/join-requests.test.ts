import { describe, expect, it } from 'vitest'
import {
  type JoinCandidate,
  type JoinRequest,
  matchStrength,
  rankJoinMatches,
  scoreJoinMatch,
} from './join-requests'

const request = (over: Partial<JoinRequest> = {}): JoinRequest => ({
  id: 'r',
  email: 'bob.now@gmail.com',
  full_name: 'Bob Miller',
  name_in_school: null,
  grad_year: null,
  old_school_email: null,
  old_personal_email: null,
  phone: null,
  member_number: null,
  initiation_year: null,
  big_name: null,
  note: null,
  status: 'pending',
  matched_person_id: null,
  decided_at: null,
  created_at: '2026-12-22T00:00:00Z',
  ...over,
})
const candidate = (over: Partial<JoinCandidate> = {}): JoinCandidate => ({
  person_id: 'p1',
  full_name: 'Robert Miller',
  first_name: 'Robert',
  last_name: 'Miller',
  preferred_name: null,
  nickname: 'Bob',
  school_email: 'rmiller@school.edu',
  personal_email: null,
  phone: '(617) 555-0100',
  member_number: '0412',
  expected_grad_year: 1998,
  initiation_date: '1995-03-04',
  big_name: 'Sam Whitaker',
  ...over,
})

describe('scoreJoinMatch', () => {
  it('counts an old email, whatever the capitals', () => {
    const m = scoreJoinMatch(request({ old_school_email: 'RMiller@School.edu' }), candidate())
    expect(m.reasons).toContain('An email matches the profile')
    expect(m.score).toBeGreaterThanOrEqual(50)
  })
  it('compares member numbers and phones loosely', () => {
    const m = scoreJoinMatch(
      request({ member_number: '#412', phone: '+1 617.555.0100' }),
      candidate()
    )
    expect(m.reasons).toEqual(
      expect.arrayContaining(['Member number matches', 'Phone number matches'])
    )
  })
  it('matches names through a nickname and a name used in school', () => {
    expect(scoreJoinMatch(request(), candidate()).reasons).toEqual([
      'Last name matches',
      'First name matches',
    ])
    const renamed = request({ full_name: 'Bob Sanders', name_in_school: 'Robert Miller' })
    expect(scoreJoinMatch(renamed, candidate()).reasons).toContain('Last name matches')
  })
  it('counts years and the big brother', () => {
    const m = scoreJoinMatch(
      request({ grad_year: 1999, initiation_year: 1995, big_name: 'S. Whitaker' }),
      candidate()
    )
    expect(m.reasons).toEqual(
      expect.arrayContaining([
        'Graduation year is one off',
        'Initiation year matches',
        'Big brother matches',
      ])
    )
  })
  it('takes a short form of a first name', () => {
    const m = scoreJoinMatch(request({ full_name: 'Rob Miller' }), candidate({ nickname: null }))
    expect(m.reasons).toContain('First name matches')
    expect(
      scoreJoinMatch(
        request({ full_name: 'Al Miller' }),
        candidate({ first_name: 'Alan', nickname: null })
      ).reasons
    ).not.toContain('First name matches')
  })
  it('gives a stranger nothing', () => {
    expect(scoreJoinMatch(request({ full_name: 'Zed Quux' }), candidate()).score).toBe(0)
  })
})

describe('rankJoinMatches', () => {
  it('puts the best first and leaves out profiles that share nothing', () => {
    const ranked = rankJoinMatches(request({ member_number: '412' }), [
      candidate({
        person_id: 'other',
        full_name: 'Ann Lee',
        first_name: 'Ann',
        last_name: 'Lee',
        nickname: null,
        member_number: '9',
      }),
      candidate({
        person_id: 'cousin',
        full_name: 'Tom Miller',
        first_name: 'Tom',
        nickname: null,
        member_number: '500',
      }),
      candidate(),
    ])
    expect(ranked.map((m) => m.candidate.person_id)).toEqual(['p1', 'cousin'])
    // A graduation year one off, and nothing else, is not worth showing.
    expect(
      rankJoinMatches(request({ full_name: 'Zed Quux', grad_year: 1999 }), [candidate()])
    ).toEqual([])
  })
})

describe('matchStrength', () => {
  it('never calls a name alone more than weak', () => {
    expect(matchStrength(scoreJoinMatch(request(), candidate()).score)).toBe('weak')
    expect(matchStrength(scoreJoinMatch(request({ grad_year: 1998 }), candidate()).score)).toBe(
      'likely'
    )
    expect(
      matchStrength(scoreJoinMatch(request({ member_number: '412' }), candidate()).score)
    ).toBe('strong')
  })
})
