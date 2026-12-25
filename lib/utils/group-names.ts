/**
 * How a group is named on screen. People say "the Epsilon Theta Chapter of
 * Sigma Nu", not the three stored names ("Sigma Nu Fraternity, Inc." /
 * "Epsilon Theta" / "Chapter"), so every screen builds its wording here.
 *
 * Two audiences: inside the app and to national the chapter goes by its
 * designation ("Epsilon Theta Chapter"); to everyone else — invitations,
 * overseeing groups, documents and polls — it goes by the organization's
 * legal name ("MIT Chapter of Sigma Nu"), see `publicGroupName`.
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
 * The name shown to people outside the chapter: the organization's legal
 * name for its primary group ("MIT Chapter of Sigma Nu"), falling back to
 * the full designation when no legal name is saved. Other groups keep
 * their own name.
 */
export function publicGroupName(input: {
  groupName: string
  isPrimary: boolean
  orgName: string
  legalName?: string | null
  parentName?: string | null
}): string {
  if (!input.isPrimary) return input.groupName.trim()
  return (
    input.legalName?.trim() || chapterFullName(input.orgName, input.parentName, input.groupName)
  )
}

/** `publicGroupName` for the current group, from the group context. */
export function publicGroupNameFromContext(ctx: {
  group: NamedGroup
  org: { name: string; legal_name?: string | null }
  parentOrg: { name: string } | null
}): string {
  return publicGroupName({
    groupName: ctx.group.name,
    isPrimary: ctx.group.is_primary,
    orgName: ctx.org.name,
    legalName: ctx.org.legal_name,
    parentName: ctx.parentOrg?.name,
  })
}

/**
 * Public name for a group row read as
 * `name, is_primary, organizations(name, legal_name)` — how one group is named
 * to another (oversight, passed-up issues, budget approvals). The primary
 * group reads as the legal name, else "Epsilon Theta Chapter"; any other
 * keeps its own name. The organization comes back only when the database
 * lets the reader see it.
 */
export function groupRowName(row: {
  name: string
  is_primary?: boolean | null
  organizations?: unknown
}): string {
  const org = row.organizations as { name?: string; legal_name?: string | null } | null | undefined
  if (!row.is_primary || !org?.name) return row.name
  return org.legal_name?.trim() || chapterName(org.name, row.name)
}

/**
 * How an invitation names the group to the person invited: the chapter by
 * its public name, any other group by its own name with the chapter after.
 */
export function inviteGroupLabel(row: {
  groupName: string | null
  groupIsPrimary: boolean
  orgName: string | null
  orgLegalName: string | null
  parentName: string | null
  primaryGroupName: string | null
}): string {
  if (!row.groupName) return 'your group'
  if (!row.orgName) return row.groupName
  const chapter = publicGroupName({
    groupName: row.groupIsPrimary ? row.groupName : (row.primaryGroupName ?? ''),
    isPrimary: true,
    orgName: row.orgName,
    legalName: row.orgLegalName,
    parentName: row.parentName,
  })
  return row.groupIsPrimary ? chapter : `${row.groupName}, ${chapter}`
}
