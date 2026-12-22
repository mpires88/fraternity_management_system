/**
 * Who may do what on one requirement (Phase 20.1 "Run by"). The database
 * decides (RLS + triggers); this mirrors the same rules for the screens so
 * they only offer what will work.
 */
export type RequirementAccess = {
  /** Sees everyone's progress and can approve, mark complete, record payments. */
  canRun: boolean
  /** Can edit the requirement and excuse people: admins and the chair. */
  canEdit: boolean
  /** Can create, archive and choose who runs it: admins only. */
  canAdmin: boolean
}

export type MyRequirementAccess = {
  /** Requirements I run (includes the ones I chair). */
  runIds: string[]
  /** Requirements I chair. */
  chairedIds: string[]
}

export const NO_REQUIREMENT_ACCESS: MyRequirementAccess = { runIds: [], chairedIds: [] }

export function resolveRequirementAccess(
  requirementId: string,
  isAdmin: boolean,
  mine: MyRequirementAccess
): RequirementAccess {
  const chairs = mine.chairedIds.includes(requirementId)
  return {
    canRun: isAdmin || chairs || mine.runIds.includes(requirementId),
    canEdit: isAdmin || chairs,
    canAdmin: isAdmin,
  }
}

/**
 * Whether the viewer may do the officer's part on one person's assignment.
 * Someone who runs a requirement never acts on their own; admins may, as
 * they always could.
 */
export function canActOnAssignment(
  access: RequirementAccess,
  viewerPersonId: string,
  assigneePersonId: string
): boolean {
  if (access.canAdmin) return true
  return access.canRun && viewerPersonId !== assigneePersonId
}

/** "Treasurer", "Treasurer and Service Committee", "A, B and C". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
