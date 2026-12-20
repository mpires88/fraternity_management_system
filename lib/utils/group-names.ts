/**
 * How a group is named on screen. People say "the Epsilon Theta Chapter of
 * Sigma Nu", not the three stored names ("Sigma Nu Fraternity, Inc." /
 * "Epsilon Theta" / "Chapter"), so every screen builds its wording here.
 *
 * The organization's primary group carries the chapter name; any other group
 * under it (housing corporation, advisory board, ...) keeps its own name and
 * shows the chapter underneath.
 */

/** What the primary group is called when its own name cannot be read
 * (people outside it cannot see its row). Matches the onboarding default. */
const DEFAULT_PRIMARY_LABEL = 'Chapter'

const LEGAL_ENDINGS = [
  /,?\s+(inc|incorporated|llc|ltd|corp|corporation|co)\.?$/i,
  /,?\s+international$/i,
  /,?\s+(national|international)?\s*(fraternity|sorority|society)$/i,
]

/** "Sigma Nu Fraternity, Inc." -> "Sigma Nu". Never returns an empty name. */
export function nationalShortName(name: string): string {
  let out = name.trim()
  for (let pass = 0; pass < 3; pass++) {
    const before = out
    for (const ending of LEGAL_ENDINGS) {
      const next = out.replace(ending, '').trim()
      if (next) out = next
    }
    if (out === before) break
  }
  return out
}

const endsWithWord = (text: string, word: string) =>
  text.toLowerCase() === word.toLowerCase() || text.toLowerCase().endsWith(` ${word.toLowerCase()}`)

/** "Epsilon Theta" + "Chapter" -> "Epsilon Theta Chapter", without doubling
 * up when either name already contains the other. */
export function chapterName(orgName: string, primaryGroupName?: string | null): string {
  const org = orgName.trim()
  const label = primaryGroupName?.trim() || DEFAULT_PRIMARY_LABEL
  if (label.toLowerCase().includes(org.toLowerCase())) return label
  // "Alpha Beta Chapter" + "Active Chapter": the organization already says it
  const lastWord = label.split(/\s+/).pop() ?? label
  if (endsWithWord(org, label) || endsWithWord(org, lastWord)) return org
  return `${org} ${label}`
}

/** "Epsilon Theta Chapter of Sigma Nu" (or just the chapter with no national). */
export function chapterFullName(
  orgName: string,
  parentName: string | null | undefined,
  primaryGroupName?: string | null
): string {
  const chapter = chapterName(orgName, primaryGroupName)
  return parentName ? `${chapter} of ${nationalShortName(parentName)}` : chapter
}

export type GroupNames = {
  /** For sentences and the first line of a two-line label. */
  short: string
  /** The smaller second line; null when there is nothing to add. */
  context: string | null
  /** One-line formal name. */
  full: string
}

export function groupNames(input: {
  groupName: string
  isPrimary: boolean
  orgName: string
  parentName?: string | null
  /** Needed for a non-primary group; falls back to "Chapter". */
  primaryGroupName?: string | null
}): GroupNames {
  const national = input.parentName ? nationalShortName(input.parentName) : null
  if (input.isPrimary) {
    const short = chapterName(input.orgName, input.groupName)
    return { short, context: national, full: national ? `${short} of ${national}` : short }
  }
  const short = input.groupName.trim()
  return {
    short,
    context: chapterFullName(input.orgName, input.parentName, input.primaryGroupName),
    full: short,
  }
}

type NamedGroup = { id: string; name: string; is_primary: boolean; organization_id: string }

/** Names for the current group, from what `getGroupContext` / `useOrg()` give. */
export function groupNamesFromContext(ctx: {
  group: NamedGroup
  org: { id: string; name: string }
  parentOrg: { name: string } | null
  allGroups: Array<{ group: NamedGroup }>
}): GroupNames {
  return groupNames({
    groupName: ctx.group.name,
    isPrimary: ctx.group.is_primary,
    orgName: ctx.org.name,
    parentName: ctx.parentOrg?.name,
    primaryGroupName: ctx.allGroups.find(
      (g) => g.group.organization_id === ctx.org.id && g.group.is_primary
    )?.group.name,
  })
}

/**
 * Name for a group row read as `name, is_primary, organizations(name)`: the
 * primary group reads "Epsilon Theta Chapter", any other keeps its own name.
 * The organization comes back only when the database lets the reader see it.
 */
export function groupRowName(row: {
  name: string
  is_primary?: boolean | null
  organizations?: unknown
}): string {
  const orgName = (row.organizations as { name?: string } | null | undefined)?.name
  return row.is_primary && orgName ? chapterName(orgName, row.name) : row.name
}
