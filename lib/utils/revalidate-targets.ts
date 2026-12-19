/**
 * Actions declare revalidation as feature paths ('/budget', '/members'), but
 * no such routes exist — group pages live at /[parent]/[org]/[group]/<feature>.
 * This maps each declared path to something Next.js can actually match.
 *
 * Group features revalidate the whole group layout: one pattern covers the
 * feature page, its detail pages (/budget/[id]) and the dashboard that
 * summarises them, for every group. Platform-admin paths are real routes
 * and pass through unchanged.
 */

export type RevalidateTarget = { path: string; type?: 'layout' | 'page' }

/** File-system route of the group layout (route group included, as Next.js requires). */
export const GROUP_LAYOUT_ROUTE = '/(app)/[parent]/[org]/[group]'

const LITERAL_PREFIXES = ['/platform-admin', '/home', '/login']

export function resolveRevalidateTargets(paths: string[] | undefined): RevalidateTarget[] {
  if (!paths || paths.length === 0) return []

  const targets = new Map<string, RevalidateTarget>()
  for (const path of paths) {
    const isLiteral = LITERAL_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
    const target: RevalidateTarget = isLiteral
      ? { path }
      : { path: GROUP_LAYOUT_ROUTE, type: 'layout' }
    targets.set(`${target.path}|${target.type ?? ''}`, target)
  }
  return [...targets.values()]
}
