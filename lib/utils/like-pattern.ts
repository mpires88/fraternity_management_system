/**
 * Escape a literal value for use inside a SQL LIKE/ILIKE pattern: `%`, `_`
 * and `\` become literals instead of wildcards. Without this, an email like
 * j_smith@x.edu used in an ilike filter also matches jasmith@x.edu — which
 * turned an admin invite into a wrong-account grant (phase 16 review).
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}
