/**
 * Core offices (Phase 20.6b): the offices every group is expected to have —
 * president, vice president, secretary, treasurer, plus a few that only
 * apply when the group uses a feature (a house manager needs a house). A core
 * office can be renamed to whatever the group calls it, never deleted.
 * The database enforces all of that; this file only shapes it for the screen.
 */

export type CoreRole = {
  id: string
  slug: string
  default_name: string
  /** Feature flag the office depends on; null = every group has it. */
  requires_feature: string | null
  display_order: number
}

export type OfficePosition = {
  id: string
  title: string
  system_role_id: string | null
}

export type CoreOfficeRow<P extends OfficePosition = OfficePosition> = {
  role: CoreRole
  /** The group's position that fills this office, if it is set up. */
  position: P | null
}

/** True when the group uses the feature this office depends on. */
export function coreRoleApplies(role: CoreRole, features: Record<string, unknown>): boolean {
  return role.requires_feature === null || features[role.requires_feature] === true
}

/**
 * The core offices to show for a group, in order: every one that applies to
 * it, plus any it has set up anyway (a feature switched off later does not
 * hide an office that exists).
 */
export function coreOfficeChecklist<P extends OfficePosition>(
  roles: CoreRole[],
  positions: P[],
  features: Record<string, unknown>
): CoreOfficeRow<P>[] {
  const byRole = new Map<string, P>()
  for (const p of positions) {
    if (p.system_role_id && !byRole.has(p.system_role_id)) byRole.set(p.system_role_id, p)
  }
  return [...roles]
    .sort((a, b) => a.display_order - b.display_order)
    .map((role) => ({ role, position: byRole.get(role.id) ?? null }))
    .filter((row) => row.position !== null || coreRoleApplies(row.role, features))
}

/** Positions that could be picked to fill a core office: not one already. */
export function linkablePositions<P extends OfficePosition>(positions: P[]): P[] {
  return positions.filter((p) => !p.system_role_id)
}

/** Is this position one of the group's core offices? */
export function isCoreOffice(position: OfficePosition, roles: CoreRole[]): boolean {
  return !!position.system_role_id && roles.some((r) => r.id === position.system_role_id)
}

/** Address-safe key for a new position, unique among the group's positions. */
export function positionSlug(title: string, taken: string[]): string {
  const base =
    title
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '') || 'position'
  const used = new Set(taken)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}_${n}`)) n++
  return `${base}_${n}`
}
