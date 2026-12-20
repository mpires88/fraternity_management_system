/**
 * App URLs are always group-scoped: /[code]/[group]/<feature>, where the code
 * is the organization's short address code (e.g. /sn-mit/chapter/requirements).
 * Notifications must store the full path — a bare '/requirements' has no
 * route and 404s.
 */

export interface GroupSlugPath {
  /** `organizations.code` */
  orgCode: string
  groupSlug: string
}

/** `/sn-mit/chapter` — the prefix every page of a group lives under. */
export function groupBasePath(path: GroupSlugPath): string {
  return `/${path.orgCode}/${path.groupSlug}`
}

export function buildGroupHref(path: GroupSlugPath, featurePath: string): string {
  const feature = featurePath.startsWith('/') ? featurePath : `/${featurePath}`
  return `${groupBasePath(path)}${feature}`
}

/** Shape of a code: lowercase letters and digits in hyphen-separated parts. */
export const ORG_CODE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** First URL segments that are real pages, so can never be a code. */
export const RESERVED_ORG_CODES = [
  'home',
  'login',
  'claim',
  'invite',
  'api',
  'national',
  'platform-admin',
  'reset-password',
  'update-password',
]

/** Null when the code is usable, else a sentence saying why not. */
export function orgCodeProblem(code: string): string | null {
  if (code.length < 2 || code.length > 32) return 'The code needs 2 to 32 characters.'
  if (!ORG_CODE_PATTERN.test(code)) {
    return 'Use lowercase letters, numbers and single hyphens only, for example sn-mit.'
  }
  if (RESERVED_ORG_CODES.includes(code)) return 'That code is the name of a page. Pick another.'
  return null
}
