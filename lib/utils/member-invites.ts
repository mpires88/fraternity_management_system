/**
 * Inviting members whose profile already exists (Phase 24). Pure: no
 * database access.
 */

/** none: no login at all · never: a login nobody has used · signed_in */
export type LoginState = 'none' | 'never' | 'signed_in'

export type MemberLogin = {
  person_id: string
  state: LoginState
  /** when the open invite link runs out; null when there is none */
  invite_expires_at: string | null
  /** when the open invite link was emailed by the site; null when it was not */
  invite_emailed_at?: string | null
}

export function hasSignedIn(login: MemberLogin | undefined): boolean {
  // No row means we were not told (a non-admin viewer): say nothing.
  return !login || login.state === 'signed_in'
}

/** What the roster says under a name; null for someone who has signed in. */
export function loginNote(login: MemberLogin | undefined): string | null {
  if (hasSignedIn(login)) return null
  return login?.invite_expires_at ? 'Invited, has not signed in' : 'Has not signed in'
}

const clean = (email: string | null | undefined) => (email ?? '').trim().toLowerCase()

/**
 * The emails an invite may be accepted with: the one it was addressed to
 * and the two on the profile. Anyone holding the link still has to know
 * one of them.
 *
 * `notUsed` are the profile's emails marked as no longer used. None of
 * them is accepted, also not as the invite's own email: an invite made
 * without another email is addressed to the school email by default, and
 * the email typed here becomes the one the person signs in with.
 */
export function acceptedInviteEmails(emails: {
  invite: string | null
  school: string | null
  personal: string | null
  notUsed?: (string | null)[]
}): string[] {
  const dead = new Set((emails.notUsed ?? []).map(clean).filter(Boolean))
  return [
    ...new Set(
      [emails.invite, emails.school, emails.personal]
        .map(clean)
        .filter((e) => e !== '' && !dead.has(e))
    ),
  ]
}

export function isAcceptedInviteEmail(email: string, accepted: string[]): boolean {
  const e = clean(email)
  return e !== '' && accepted.includes(e)
}

export const INVITE_EMAIL_REFUSED =
  'That email is not the one this invitation is for. Use the school or personal email your chapter has for you, or ask an officer to send a link to your current email.'
