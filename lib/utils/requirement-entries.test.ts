import { describe, expect, it } from 'vitest'
import {
  entryAmountLabel,
  entryConfirmation,
  entryConfirmationSummary,
  entryState,
  splitWaitingEntries,
} from './requirement-entries'

describe('entryConfirmation', () => {
  it('falls back to the officers who run it', () => {
    expect(entryConfirmation(undefined)).toBe('runners')
    expect(entryConfirmation('anything')).toBe('runners')
    expect(entryConfirmation('none')).toBe('none')
    expect(entryConfirmation('named_member')).toBe('named_member')
  })
})

describe('entryConfirmationSummary', () => {
  it('says nothing for the usual officer check', () => {
    expect(entryConfirmationSummary('runners', false)).toBeNull()
  })
  it('mentions once-per-person only with a named member', () => {
    expect(entryConfirmationSummary('named_member', true)).toContain('each person counts once')
    expect(entryConfirmationSummary('named_member', false)).not.toContain('once')
    expect(entryConfirmationSummary('none', true)).toBe('Entries count as soon as they are logged')
  })
})

describe('entryState', () => {
  const base = { approved_by: null, with_person_id: null }
  it('waits for an officer when nobody is named', () => {
    expect(entryState(base)).toEqual({ counts: false, label: 'Waiting for an officer' })
  })
  it('waits for the member named', () => {
    expect(entryState({ ...base, with_person_id: 'p2', with_person_name: 'Sam Okafor' })).toEqual({
      counts: false,
      label: 'Waiting for Sam Okafor to confirm',
    })
  })
  it('counts quietly once an officer approved it', () => {
    expect(entryState({ ...base, approved_by: 'p9' })).toEqual({ counts: true, label: null })
  })
  it('names who confirmed a named entry', () => {
    expect(
      entryState({ approved_by: 'p2', with_person_id: 'p2', with_person_name: 'Sam Okafor' }).label
    ).toBe('Confirmed by Sam Okafor')
    expect(
      entryState({
        approved_by: 'p9',
        approved_by_name: 'Dana Reyes',
        with_person_id: 'p2',
        with_person_name: 'Sam Okafor',
      }).label
    ).toBe('Confirmed by Dana Reyes for Sam Okafor')
  })
})

describe('splitWaitingEntries', () => {
  it('separates entries by who they wait on', () => {
    const out = splitWaitingEntries([
      { id: 'a', with_person_id: null },
      { id: 'b', with_person_id: 'p2' },
    ])
    expect(out.forOfficers.map((e) => e.id)).toEqual(['a'])
    expect(out.forNamed.map((e) => e.id)).toEqual(['b'])
  })
})

describe('entryAmountLabel', () => {
  it('adds the person named', () => {
    expect(entryAmountLabel(1, 'interviews', 'Sam Okafor')).toBe('1 interview with Sam Okafor')
    expect(entryAmountLabel(2.5, null)).toBe('2.5 units')
  })
})
