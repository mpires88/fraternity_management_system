import { describe, expect, it } from 'vitest'
import {
  acceptedInviteEmails,
  hasSignedIn,
  isAcceptedInviteEmail,
  loginNote,
  type MemberLogin,
} from './member-invites'

const login = (over: Partial<MemberLogin>): MemberLogin => ({
  person_id: 'p',
  state: 'none',
  invite_expires_at: null,
  ...over,
})

describe('loginNote', () => {
  it('says nothing for someone who has signed in, or when we were not told', () => {
    expect(loginNote(login({ state: 'signed_in' }))).toBeNull()
    expect(loginNote(undefined)).toBeNull()
    expect(hasSignedIn(undefined)).toBe(true)
  })
  it('marks a profile with no login and one whose login was never used alike', () => {
    expect(loginNote(login({ state: 'none' }))).toBe('Has not signed in')
    expect(loginNote(login({ state: 'never' }))).toBe('Has not signed in')
  })
  it('says when an invite is open', () => {
    expect(loginNote(login({ invite_expires_at: '2027-01-20T00:00:00Z' }))).toBe(
      'Invited, has not signed in'
    )
  })
})

describe('acceptedInviteEmails', () => {
  const accepted = acceptedInviteEmails({
    invite: 'New@Mail.com',
    school: ' jd@school.edu',
    personal: null,
  })
  it('takes the invite email and the emails on the profile, tidied', () => {
    expect(accepted).toEqual(['new@mail.com', 'jd@school.edu'])
    expect(
      acceptedInviteEmails({ invite: 'a@b.co', school: 'A@B.co', personal: 'a@b.co' })
    ).toEqual(['a@b.co'])
  })
  it('never accepts an email marked as no longer used, even as the invite email', () => {
    expect(
      acceptedInviteEmails({
        invite: 'old@school.edu',
        school: null,
        personal: 'now@mail.com',
        notUsed: ['Old@School.edu ', null],
      })
    ).toEqual(['now@mail.com'])
    expect(
      acceptedInviteEmails({
        invite: 'typed@mail.com',
        school: null,
        personal: null,
        notUsed: ['old@school.edu'],
      })
    ).toEqual(['typed@mail.com'])
  })
  it('accepts any of them whatever the capitals, and nothing else', () => {
    expect(isAcceptedInviteEmail(' JD@School.edu ', accepted)).toBe(true)
    expect(isAcceptedInviteEmail('someone@else.com', accepted)).toBe(false)
    expect(isAcceptedInviteEmail('', accepted)).toBe(false)
  })
})
