/**
 * Chapter address codes (`/snu-mit/chapter/…`). A code has two assigned
 * parts: the national's three letters and the school's two to six letters
 * or digits. Neither can be worked out by rule, so both are stored and set
 * by a platform admin; these helpers only tidy and check what is typed.
 */
export const NATIONAL_CODE = /^[a-z]{3}$/
export const SCHOOL_CODE = /^[a-z][a-z0-9]{1,5}$/

/** What someone typed, as a code would be stored: small letters and digits only. */
export function tidyCode(typed: string): string {
  return typed.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function nationalCodeProblem(code: string): string | null {
  return NATIONAL_CODE.test(code) ? null : 'A national code is exactly three letters.'
}

export function schoolCodeProblem(code: string): string | null {
  return SCHOOL_CODE.test(code)
    ? null
    : 'A school code is two to six letters or digits, starting with a letter.'
}

/** A first guess for a school from its abbreviation ("U.C.L.A." gives "ucla"), or null. */
export function suggestSchoolCode(abbreviation: string | null | undefined): string | null {
  const guess = tidyCode(abbreviation ?? '')
  return SCHOOL_CODE.test(guess) ? guess : null
}

/** The code a chapter would be given, or null while either part is missing. */
export function chapterCodeFrom(
  nationalCode: string | null | undefined,
  schoolCode: string | null | undefined
): string | null {
  return nationalCode && schoolCode ? `${nationalCode}-${schoolCode}` : null
}

/**
 * Whether a chapter's code already has the assigned form. A number added
 * for a second chapter at the same school ("snu-mit-2") still counts.
 */
export function codeMatches(code: string, expected: string | null): boolean {
  if (!expected) return true
  return code === expected || new RegExp(`^${expected}-\\d+$`).test(code)
}
