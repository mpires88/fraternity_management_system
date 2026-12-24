/**
 * A person's emails and what they have said about them (Phase 25.4):
 * which one is the main one, and which they no longer use. Pure.
 */

export type EmailSlot = 'school' | 'personal'

export type PersonEmails = {
  school_email: string | null
  personal_email: string | null
  primary_email?: EmailSlot | null
  school_email_inactive?: boolean | null
  personal_email_inactive?: boolean | null
}

export type EmailEntry = {
  slot: EmailSlot
  address: string
  /** the person's chosen main email */
  primary: boolean
  /** marked as no longer used; kept on the profile, never written to */
  inactive: boolean
}

const clean = (v: string | null | undefined) => v?.trim() || null

/** The emails on a profile, school first; a personal email equal to the school one is not repeated. */
export function emailEntries(p: PersonEmails): EmailEntry[] {
  const school = clean(p.school_email)
  const personal = clean(p.personal_email)
  const out: EmailEntry[] = []
  if (school) {
    out.push({
      slot: 'school',
      address: school,
      primary: p.primary_email === 'school',
      inactive: p.school_email_inactive === true,
    })
  }
  if (personal && personal.toLowerCase() !== school?.toLowerCase()) {
    out.push({
      slot: 'personal',
      address: personal,
      primary: p.primary_email === 'personal',
      inactive: p.personal_email_inactive === true,
    })
  }
  return out
}

/** The addresses the site may write to: those still in use, the primary first. */
export function contactEmails(p: PersonEmails): string[] {
  return emailEntries(p)
    .filter((e) => !e.inactive)
    .sort((a, b) => Number(b.primary) - Number(a.primary))
    .map((e) => e.address)
}

/**
 * The one address for a message that goes to a single inbox: the primary
 * if chosen, else the personal email, else the school one (what the site
 * did before there was a choice). Null when none is in use.
 */
export function bestEmail(p: PersonEmails): string | null {
  const usable = emailEntries(p).filter((e) => !e.inactive)
  return (
    (
      usable.find((e) => e.primary) ??
      usable.find((e) => e.slot === 'personal') ??
      usable[0] ??
      null
    )?.address ?? null
  )
}

/**
 * The change to save when an email is marked as no longer used (or used
 * again). Marking the primary one moves "primary" off it, since the site
 * must not write to it.
 */
export function withInactive(
  p: PersonEmails,
  slot: EmailSlot,
  inactive: boolean
): Pick<PersonEmails, 'primary_email' | 'school_email_inactive' | 'personal_email_inactive'> {
  return {
    primary_email: inactive && p.primary_email === slot ? null : (p.primary_email ?? null),
    school_email_inactive: slot === 'school' ? inactive : p.school_email_inactive === true,
    personal_email_inactive: slot === 'personal' ? inactive : p.personal_email_inactive === true,
  }
}
