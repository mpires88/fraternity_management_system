import { describe, expect, it } from 'vitest'
import { bestEmail, contactEmails, emailEntries, withInactive } from './person-emails'

const both = { school_email: 'a@school.edu', personal_email: 'a@home.com' }

describe('emailEntries', () => {
  it('lists school then personal with their marks', () => {
    expect(
      emailEntries({ ...both, primary_email: 'personal', school_email_inactive: true })
    ).toEqual([
      { slot: 'school', address: 'a@school.edu', primary: false, inactive: true },
      { slot: 'personal', address: 'a@home.com', primary: true, inactive: false },
    ])
  })
  it('does not repeat a personal email that is the school one', () => {
    expect(
      emailEntries({ school_email: 'A@school.edu', personal_email: 'a@school.edu ' })
    ).toHaveLength(1)
    expect(emailEntries({ school_email: null, personal_email: ' ' })).toEqual([])
  })
})

describe('contactEmails', () => {
  it('leaves out one no longer used and puts the primary first', () => {
    expect(contactEmails(both)).toEqual(['a@school.edu', 'a@home.com'])
    expect(contactEmails({ ...both, primary_email: 'personal' })).toEqual([
      'a@home.com',
      'a@school.edu',
    ])
    expect(contactEmails({ ...both, school_email_inactive: true })).toEqual(['a@home.com'])
    expect(
      contactEmails({ ...both, school_email_inactive: true, personal_email_inactive: true })
    ).toEqual([])
  })
})

describe('bestEmail', () => {
  it('prefers the primary, then personal, then school', () => {
    expect(bestEmail({ ...both, primary_email: 'school' })).toBe('a@school.edu')
    expect(bestEmail(both)).toBe('a@home.com')
    expect(bestEmail({ school_email: 'a@school.edu', personal_email: null })).toBe('a@school.edu')
  })
  it('never picks one no longer used', () => {
    expect(bestEmail({ ...both, personal_email_inactive: true })).toBe('a@school.edu')
    expect(
      bestEmail({ ...both, school_email_inactive: true, personal_email_inactive: true })
    ).toBeNull()
  })
})

describe('withInactive', () => {
  it('moves primary off an email marked as no longer used', () => {
    expect(withInactive({ ...both, primary_email: 'school' }, 'school', true)).toEqual({
      primary_email: null,
      school_email_inactive: true,
      personal_email_inactive: false,
    })
  })
  it('keeps the other email and the primary as they were', () => {
    expect(
      withInactive(
        { ...both, primary_email: 'personal', school_email_inactive: true },
        'school',
        false
      )
    ).toEqual({
      primary_email: 'personal',
      school_email_inactive: false,
      personal_email_inactive: false,
    })
  })
})
