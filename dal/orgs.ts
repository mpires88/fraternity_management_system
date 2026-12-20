import { type DbClient, untypedClient } from '@/dal/types'
import type { GroupSlugPath } from '@/lib/utils/hrefs'

/**
 * Resolves a group's URL path (organization code / group slug) for building
 * group-scoped hrefs. Returns null if the chain is incomplete.
 */
export async function getGroupSlugPathDal(
  supabase: DbClient,
  groupId: string
): Promise<GroupSlugPath | null> {
  const { data } = await untypedClient(supabase)
    .from('groups')
    .select('slug, organizations(code)')
    .eq('id', groupId)
    .maybeSingle()

  const org = data?.organizations as unknown as { code: string } | null
  if (!data || !org?.code) return null
  return { orgCode: org.code, groupSlug: data.slug }
}

/**
 * The address code for an organization addressed the old way
 * (/parent-slug/org-slug/...), so old links can be redirected. An independent
 * organization used its own slug in both places.
 */
export async function getOrgCodeByLegacySlugsDal(
  supabase: DbClient,
  parentSlug: string,
  orgSlug: string
): Promise<string | null> {
  const { data } = await untypedClient(supabase)
    .from('organizations')
    .select('code, parent_organizations(slug)')
    .eq('slug', orgSlug)
    .maybeSingle()
  if (!data?.code) return null
  const parent = data.parent_organizations as unknown as { slug: string } | null
  return (parent?.slug ?? orgSlug) === parentSlug ? data.code : null
}

export interface GroupPickerGroup {
  id: string
  name: string
  slug: string
  group_type: string | null
  isPrimary: boolean
  roleName: string
  statusName: string
  memberCount: number
}

export interface GroupPickerData {
  parentOrgName: string | null
  orgName: string
  groups: GroupPickerGroup[]
}

/**
 * Data for the group picker landing page: the org's groups the person
 * actually belongs to (active, non-expelled), with role/status labels and
 * member counts. Person is resolved via persons.auth_user_id — never assume
 * persons.id equals the auth uid.
 */
export async function getGroupPickerDataDal(
  supabase: DbClient,
  authUserId: string,
  orgCode: string
): Promise<GroupPickerData | null> {
  const { data: org } = await untypedClient(supabase)
    .from('organizations')
    .select('id, name, parent_organizations(name)')
    .eq('code', orgCode)
    .maybeSingle()
  if (!org) return null
  const parentOrg = {
    name: (org.parent_organizations as unknown as { name: string } | null)?.name ?? null,
  }

  const { data: personRow } = await supabase
    .from('persons')
    .select('id')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (!personRow) return { parentOrgName: parentOrg.name, orgName: org.name, groups: [] }

  const { data: memberships } = await supabase
    .from('group_memberships')
    .select('group_id, role_types(name), status_definitions(name, slug)')
    .eq('person_id', personRow.id)
    .is('ended_at', null)

  const active = (memberships ?? []).filter(
    (m) => (m.status_definitions as { slug: string } | null)?.slug !== 'expelled'
  )
  const activeGroupIds = [...new Set(active.map((m) => m.group_id))]
  if (activeGroupIds.length === 0) {
    return { parentOrgName: parentOrg.name, orgName: org.name, groups: [] }
  }

  const [{ data: groups }, { data: allMembers }] = await Promise.all([
    supabase
      .from('groups')
      .select('id, name, slug, group_type, is_primary')
      .eq('organization_id', org.id)
      .in('id', activeGroupIds)
      .order('is_primary', { ascending: false }),
    supabase
      .from('group_memberships')
      .select('group_id, status_definitions(slug)')
      .in('group_id', activeGroupIds)
      .is('ended_at', null),
  ])

  const counts: Record<string, number> = {}
  for (const m of allMembers ?? []) {
    if ((m.status_definitions as { slug: string } | null)?.slug !== 'expelled') {
      counts[m.group_id] = (counts[m.group_id] ?? 0) + 1
    }
  }

  return {
    parentOrgName: parentOrg.name,
    orgName: org.name,
    groups: (groups ?? []).map((g) => {
      const membership = active.find((m) => m.group_id === g.id)
      return {
        id: g.id,
        name: g.name,
        slug: g.slug,
        group_type: g.group_type,
        isPrimary: g.is_primary === true,
        roleName: (membership?.role_types as { name: string } | null)?.name ?? 'Member',
        statusName: (membership?.status_definitions as { name: string } | null)?.name ?? 'Active',
        memberCount: counts[g.id] ?? 0,
      }
    }),
  }
}

export interface MyOrganization {
  id: string
  name: string
  slug: string
  /** Address code: `/${code}` is the organization's group picker */
  code: string
  parentName: string | null
  logoUrl: string | null
  groups: { name: string; slug: string; isPrimary: boolean }[]
}

/**
 * The organizations a person belongs to (via active, non-expelled group
 * memberships), with the groups they hold in each — drives the post-login
 * organization picker.
 */
export async function getMyOrganizationsDal(
  supabase: DbClient,
  authUserId: string
): Promise<MyOrganization[]> {
  const { data: personRow } = await supabase
    .from('persons')
    .select('id')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (!personRow) return []

  const { data: memberships } = await supabase
    .from('group_memberships')
    .select(
      'group_id, status_definitions(slug), groups(id, name, slug, is_primary, organizations(id, name, slug, code, logo_url, parent_organizations(name)))'
    )
    .eq('person_id', personRow.id)
    .is('ended_at', null)

  const orgs = new Map<string, MyOrganization>()
  for (const m of memberships ?? []) {
    if ((m.status_definitions as { slug: string } | null)?.slug === 'expelled') continue
    const g = m.groups as unknown as {
      id: string
      name: string
      slug: string
      is_primary: boolean | null
      organizations: {
        id: string
        name: string
        slug: string
        code: string
        logo_url: string | null
        parent_organizations: { name: string } | null
      } | null
    } | null
    if (!g?.organizations) continue
    const o = g.organizations
    if (!orgs.has(o.id)) {
      orgs.set(o.id, {
        id: o.id,
        name: o.name,
        slug: o.slug,
        code: o.code,
        parentName: o.parent_organizations?.name ?? null,
        logoUrl: o.logo_url,
        groups: [],
      })
    }
    const entry = orgs.get(o.id)!
    if (!entry.groups.some((eg) => eg.slug === g.slug)) {
      entry.groups.push({ name: g.name, slug: g.slug, isPrimary: g.is_primary === true })
    }
  }
  return [...orgs.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Resolves where to send a newly-logged-in user.
 *
 * One group  → /[code]/[group]/dashboard
 * Multiple groups in same org → /[code] (landing page to choose)
 * Multiple orgs → /[code] of the first one (for now)
 */
export async function resolvePostLoginRedirect(
  supabase: DbClient,
  userId: string
): Promise<string | null> {
  // Resolve person_id from auth_user_id
  const { data: personRow } = await supabase
    .from('persons')
    .select('id')
    .eq('auth_user_id', userId)
    .single()
  if (!personRow) return null

  const { data: memberships } = await supabase
    .from('group_memberships')
    .select('group_id, status_definitions(slug)')
    .eq('person_id', personRow.id)
    .is('ended_at', null)

  const active = (memberships ?? []).filter((m) => {
    const sd = m.status_definitions as { slug: string } | null
    return sd?.slug !== 'expelled'
  })

  if (active.length === 0) return null

  // Get all groups with their org info
  const groupIds = [...new Set(active.map((m) => m.group_id))]

  const { data: groups } = await untypedClient(supabase)
    .from('groups')
    .select('id, slug, organization_id, organizations(code)')
    .in('id', groupIds)

  if (!groups || groups.length === 0) return null

  // Build the org URL base
  const firstGroup = groups[0]
  const orgCode = (firstGroup.organizations as unknown as { code: string } | null)?.code
  if (!orgCode) return null
  const basePath = `/${orgCode}`

  // Check if multiple groups in the same org
  const orgId = firstGroup.organization_id
  const groupsInSameOrg = groups.filter((g) => g.organization_id === orgId)

  if (groupsInSameOrg.length === 1) {
    // Single group → go directly to dashboard
    return `${basePath}/${firstGroup.slug}/dashboard`
  }

  // Multiple groups → landing page to choose
  return basePath
}

/** A national (parent) organization by URL slug. */
export async function getParentOrgBySlugDal(
  supabase: DbClient,
  slug: string
): Promise<{ id: string; name: string; slug: string } | null> {
  const { data } = await supabase
    .from('parent_organizations')
    .select('id, name, slug')
    .eq('slug', slug)
    .maybeSingle()
  return data
}
