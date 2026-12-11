/**
 * Family lines (big brother / little brother lineage) for a roster. Pure.
 *
 * Rule (user, 2026-12-11): every brother has a big brother unless he is one of
 * the founders. A person with no big brother on this roster starts a line; if
 * he is not a founder that is a gap for an officer to fix.
 */

export type LineagePerson = {
  id: string
  bigId: string | null
}

export type LineageNode<T extends LineagePerson> = {
  person: T
  littles: LineageNode<T>[]
}

export type LineStart = 'founder' | 'missing_big' | 'big_off_roster' | 'loop'

export type FamilyLine<T extends LineagePerson> = LineageNode<T> & {
  /** Why this person is at the top of a line */
  start: LineStart
  /** Everyone in the line, the top person included */
  size: number
}

export type FamilyLines<T extends LineagePerson> = {
  /** Lines with at least one little, largest first */
  lines: FamilyLine<T>[]
  /** People with no big brother and no littles on this roster */
  unlinked: { person: T; start: LineStart }[]
}

function countNodes<T extends LineagePerson>(node: LineageNode<T>): number {
  return 1 + node.littles.reduce((sum, l) => sum + countNodes(l), 0)
}

/**
 * Groups a roster into family lines. `people` may repeat a person (one row per
 * role); the first occurrence wins. Input order is kept among littles, so pass
 * the roster in the order littles should be listed.
 */
export function buildFamilyLines<T extends LineagePerson>(
  people: T[],
  founderIds: ReadonlySet<string> = new Set()
): FamilyLines<T> {
  const byId = new Map<string, T>()
  for (const p of people) if (!byId.has(p.id)) byId.set(p.id, p)

  const littlesOf = new Map<string, T[]>()
  for (const p of byId.values()) {
    if (p.bigId && p.bigId !== p.id && byId.has(p.bigId)) {
      const list = littlesOf.get(p.bigId) ?? []
      list.push(p)
      littlesOf.set(p.bigId, list)
    }
  }

  const placed = new Set<string>()
  const grow = (person: T): LineageNode<T> => {
    placed.add(person.id)
    const littles = (littlesOf.get(person.id) ?? [])
      .filter((l) => !placed.has(l.id))
      .map((l) => grow(l))
    return { person, littles }
  }

  const tops: { node: LineageNode<T>; start: LineStart }[] = []
  for (const p of byId.values()) {
    const bigOnRoster = !!p.bigId && p.bigId !== p.id && byId.has(p.bigId)
    if (bigOnRoster) continue
    const start: LineStart = founderIds.has(p.id)
      ? 'founder'
      : p.bigId && p.bigId !== p.id
        ? 'big_off_roster'
        : 'missing_big'
    tops.push({ node: grow(p), start })
  }
  // Anyone still unplaced sits in a loop (A's big is B, B's big is A). Break
  // it at the first person so nobody disappears from the page.
  for (const p of byId.values()) {
    if (!placed.has(p.id)) tops.push({ node: grow(p), start: 'loop' })
  }

  const lines: FamilyLine<T>[] = []
  const unlinked: FamilyLines<T>['unlinked'] = []
  for (const { node, start } of tops) {
    if (node.littles.length === 0) unlinked.push({ person: node.person, start })
    else lines.push({ ...node, start, size: countNodes(node) })
  }
  lines.sort((a, b) => b.size - a.size)
  return { lines, unlinked }
}
