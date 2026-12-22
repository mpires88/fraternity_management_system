type Member = {
  person_id: string
  role_type_id: string | null
  status_slug: string
  status_id?: string | null
}
type PositionHolder = { person_id: string; position_id: string }
type SubgroupMember = { person_id: string; subgroup_id: string }

export type AudienceContext = {
  members: Member[]
  positionHolders: PositionHolder[]
  subgroupMembers: SubgroupMember[]
  /**
   * The chapter setting: do candidates get what is for "All active members"?
   * Left out = yes.
   */
  candidatesCountAsActive?: boolean
}

/**
 * Statuses that are members of the group but not "active members": they are
 * left out of "All active members" (user decision 2026-12-21). A chapter's own
 * extra statuses count as active. Same list in SQL, migration 20261221000006.
 */
export const NOT_ACTIVE_STATUS_SLUGS = ['expelled', 'away', 'alumni', 'alumni_brother']

export type AudienceSpec = {
  assign_to: 'all_active' | 'role_types' | 'statuses' | 'positions' | 'subgroups' | 'custom'
  audience_role_type_ids?: string[] | null
  audience_status_ids?: string[] | null
  audience_position_ids?: string[] | null
  audience_subgroup_ids?: string[] | null
  custom_person_ids?: string[] | null
}

/**
 * Who a requirement is for, right now. The database does the same when
 * someone joins or changes status during the term
 * (`requirement_audience_person_ids`, migration 20261221000004): keep the two
 * in step.
 */
export function expandAudience(spec: AudienceSpec, ctx: AudienceContext): string[] {
  const activeMembers = ctx.members.filter((m) => m.status_slug !== 'expelled')

  switch (spec.assign_to) {
    case 'all_active':
      return dedupe(
        activeMembers
          .filter((m) => !NOT_ACTIVE_STATUS_SLUGS.includes(m.status_slug))
          .filter((m) => ctx.candidatesCountAsActive !== false || m.status_slug !== 'candidate')
          .map((m) => m.person_id)
      )

    case 'role_types': {
      const ids = new Set(spec.audience_role_type_ids ?? [])
      return dedupe(
        activeMembers
          .filter((m) => m.role_type_id && ids.has(m.role_type_id))
          .map((m) => m.person_id)
      )
    }

    // A chosen status is taken at its word, so this is the one audience that
    // does not skip expelled members by itself.
    case 'statuses': {
      const ids = new Set(spec.audience_status_ids ?? [])
      return dedupe(
        ctx.members.filter((m) => m.status_id && ids.has(m.status_id)).map((m) => m.person_id)
      )
    }

    case 'positions': {
      const ids = new Set(spec.audience_position_ids ?? [])
      return dedupe(
        ctx.positionHolders.filter((h) => ids.has(h.position_id)).map((h) => h.person_id)
      )
    }

    case 'subgroups': {
      const ids = new Set(spec.audience_subgroup_ids ?? [])
      return dedupe(
        ctx.subgroupMembers.filter((m) => ids.has(m.subgroup_id)).map((m) => m.person_id)
      )
    }

    case 'custom':
      return dedupe(spec.custom_person_ids ?? [])
  }
}

function dedupe(ids: string[]): string[] {
  return [...new Set(ids)]
}

const AUDIENCE_FALLBACK: Record<string, string> = {
  all_active: 'All active members',
  role_types: 'Chosen roles',
  statuses: 'Chosen statuses',
  positions: 'Chosen positions',
  subgroups: 'Chosen subgroups',
  custom: 'Chosen people',
}

type AudienceDescription = {
  assign_to: string
  audience_role_type_ids?: string[] | null
  audience_status_ids?: string[] | null
  audience_position_ids?: string[] | null
  audience_subgroup_ids?: string[] | null
}

/**
 * "Who it is for" in words, naming the chosen statuses, roles, positions or
 * subgroups when their names are known ("Status: Candidate"). Falls back to
 * the general wording ("Chosen statuses") when a name is missing.
 */
export function describeAudience(spec: AudienceDescription, names: Record<string, string>): string {
  const fallback = AUDIENCE_FALLBACK[spec.assign_to] ?? spec.assign_to
  const chosen: Record<string, { prefix: string; ids: string[] | null | undefined }> = {
    role_types: { prefix: 'Role', ids: spec.audience_role_type_ids },
    statuses: { prefix: 'Status', ids: spec.audience_status_ids },
    positions: { prefix: 'Position', ids: spec.audience_position_ids },
    subgroups: { prefix: 'Subgroup', ids: spec.audience_subgroup_ids },
  }
  const pick = chosen[spec.assign_to]
  if (!pick?.ids?.length) return fallback
  const found = pick.ids.map((id) => names[id])
  if (found.some((name) => !name)) return fallback
  return `${pick.prefix}: ${found.join(', ')}`
}
