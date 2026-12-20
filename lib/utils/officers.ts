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
  /** Set for an outgoing officer in the handover period: the first day
   * (YYYY-MM-DD) they no longer hold the position. */
  outgoing_until?: string | null
}

export type OfficerRow = { position: OfficerPosition; holders: OfficerHolder[] }
export type OfficerSection = { type: string; rows: OfficerRow[] }

// Leadership first; unknown types fall in before "other"
const TYPE_ORDER = ['exec', 'board', 'house', 'committee']

const holderRank = (h: OfficerHolder) => (h.outgoing_until ? 2 : h.is_acting ? 1 : 0)

function typeRank(type: string): number {
  if (type === 'other') return TYPE_ORDER.length + 1
  const i = TYPE_ORDER.indexOf(type)
  return i === -1 ? TYPE_ORDER.length : i
}

/**
 * Group positions by type, each with its holders (current, then acting, then
 * outgoing; by name within each). A position nobody holds stays in the list with no holders — a vacancy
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
      (a, b) => holderRank(a) - holderRank(b) || a.full_name.localeCompare(b.full_name)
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
      if (r.holders.some((h) => !h.outgoing_until)) filled++
      else vacant++
    }
  }
  return { filled, vacant }
}

/** The part of a membership's status that bears on holding office. */
export type OfficeStanding = {
  slug: string | null
  override_can_hold_office: boolean | null
} | null

/**
 * Whether a position counts for this person (user decision 2026-12-19: an
 * alumni-status member gets no officer access from a position, even one never
 * ended). Driven by the status's own `override_can_hold_office` flag — never a
 * status name — and, with several active memberships in the group, one whose
 * status allows office is enough. Keep in step with the SQL helper
 * `get_my_office_eligible_group_ids()`.
 */
export function mayHoldOffice(standings: OfficeStanding[]): boolean {
  return standings.some(
    (s) => s != null && s.slug !== 'expelled' && s.override_can_hold_office !== false
  )
}
