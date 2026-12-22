/**
 * Subgroup rules that need no database (Phase 20.6a). Subgroups are never
 * deleted and never duplicated: a name is unique within a group, archived
 * ones included, so a new name is checked against every subgroup first.
 */

export type NamedSubgroup = { id: string; name: string; archived_at: string | null }

/** How the database compares names: `lower(btrim(name))`. */
export const subgroupNameKey = (name: string) => name.trim().toLowerCase()

export type NameClash =
  | { kind: 'active'; subgroup: NamedSubgroup }
  | { kind: 'archived'; subgroup: NamedSubgroup }

/** The subgroup that already has this name, if any (`exceptId` = the one being renamed). */
export function findNameClash(
  name: string,
  subgroups: NamedSubgroup[],
  exceptId?: string
): NameClash | null {
  const key = subgroupNameKey(name)
  const match = subgroups.find((s) => s.id !== exceptId && subgroupNameKey(s.name) === key)
  if (!match) return null
  return { kind: match.archived_at ? 'archived' : 'active', subgroup: match }
}

/** A web-address name for a new subgroup that no other subgroup of the group uses. */
export function subgroupSlug(name: string, taken: string[]): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '') || 'subgroup'
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base}_${n}`)) n += 1
  return `${base}_${n}`
}

/** Subgroup kinds whose members vote, so "voting or not" is shown. */
export const BOARD_TYPES = ['exec_board', 'advisory_board']
export const isBoard = (subgroupType: string | null) => BOARD_TYPES.includes(subgroupType ?? '')

export type CurrentMember = { person_id: string; is_voting: boolean; via_position: boolean }

/** "5 members, 4 voting" for a board; plain count otherwise. */
export function memberSummary(members: CurrentMember[], board: boolean): string {
  const n = members.length
  const text = `${n} member${n !== 1 ? 's' : ''}`
  if (!board || n === 0) return text
  return `${text}, ${members.filter((m) => m.is_voting).length} voting`
}
