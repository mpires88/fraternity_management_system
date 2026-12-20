/**
 * What `provision_advisory_group` will do with the first admin's email
 * (18.7; preview added by user decision 2026-12-19: show the match and ask
 * before creating anything). Pure — the lookup lives in the DAL.
 *
 * Mirrors the SQL: an exact, case-insensitive match on a person's personal or
 * school email. Exactly one match → the group is added to that person (the
 * typed name is not used); none → a new person; more than one → refused.
 */

export type EmailMatch = {
  person_id: string
  full_name: string
  has_account: boolean
  /** Names of the groups the person currently belongs to */
  groups: string[]
}

export type AdvisoryAdminPreview =
  | { outcome: 'new' }
  | { outcome: 'existing'; match: EmailMatch }
  | { outcome: 'ambiguous'; matches: EmailMatch[] }

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

/** Keeps only the rows whose personal or school email is exactly this one —
 * the database search is a pattern match, where `_` stands for any character. */
export function exactEmailMatches<
  T extends { personal_email: string | null; school_email: string | null },
>(rows: T[], email: string): T[] {
  const wanted = normalizeEmail(email)
  return rows.filter(
    (r) =>
      (r.personal_email ?? '').toLowerCase() === wanted ||
      (r.school_email ?? '').toLowerCase() === wanted
  )
}

export function previewAdvisoryAdmin(matches: EmailMatch[]): AdvisoryAdminPreview {
  if (matches.length === 0) return { outcome: 'new' }
  if (matches.length === 1) return { outcome: 'existing', match: matches[0] }
  return { outcome: 'ambiguous', matches }
}
