/**
 * The officers list (PLAN 18.5): a group's positions with whoever holds them
 * in one term. Pure — the same shape serves the group's own page and an
 * overseer's read-only view (18.4).
 */

export type OfficerPosition = {
  id: string
  title: string
  type: string | null
  display_order: number | null
}

export type OfficerHolder = {
  position_id: string
  person_id: string
  full_name: string
  profile_photo: string | null
  email: string | null
  is_acting: boolean
}

export type OfficerRow = { position: OfficerPosition; holders: OfficerHolder[] }
export type OfficerSection = { type: string; rows: OfficerRow[] }

// Leadership first; unknown types fall in before "other"
const TYPE_ORDER = ['exec', 'board', 'house', 'committee']

function typeRank(type: string): number {
  if (type === 'other') return TYPE_ORDER.length + 1
  const i = TYPE_ORDER.indexOf(type)
  return i === -1 ? TYPE_ORDER.length : i
}

/**
 * Group positions by type, each with its holders (acting holders last, then by
 * name). A position nobody holds stays in the list with no holders — a vacancy
 * is information. Holders of a position that is not in `positions` are dropped.
 */
export function buildOfficerSections(
  positions: OfficerPosition[],
  holders: OfficerHolder[]
): OfficerSection[] {
  const byPosition = new Map<string, OfficerHolder[]>()
  for (const h of holders) {
    const list = byPosition.get(h.position_id)
    if (list) list.push(h)
    else byPosition.set(h.position_id, [h])
  }

  const sections = new Map<string, OfficerRow[]>()
  const ordered = [...positions].sort(
    (a, b) =>
      (a.display_order ?? Number.MAX_SAFE_INTEGER) - (b.display_order ?? Number.MAX_SAFE_INTEGER) ||
      a.title.localeCompare(b.title)
  )
  for (const position of ordered) {
    const type = position.type ?? 'other'
    const rowHolders = [...(byPosition.get(position.id) ?? [])].sort(
      (a, b) => Number(a.is_acting) - Number(b.is_acting) || a.full_name.localeCompare(b.full_name)
    )
    const rows = sections.get(type)
    const row = { position, holders: rowHolders }
    if (rows) rows.push(row)
    else sections.set(type, [row])
  }

  return [...sections.entries()]
    .sort(([a], [b]) => typeRank(a) - typeRank(b) || a.localeCompare(b))
    .map(([type, rows]) => ({ type, rows }))
}

export function countOfficers(sections: OfficerSection[]): { filled: number; vacant: number } {
  let filled = 0
  let vacant = 0
  for (const s of sections) {
    for (const r of s.rows) {
      if (r.holders.length > 0) filled++
      else vacant++
    }
  }
  return { filled, vacant }
}
