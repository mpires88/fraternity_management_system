import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { canSeeOversightDal } from '@/dal/oversight'
import { buildEffectiveSettingsDal, getOverseerTierDal } from '@/dal/platform-settings'
import { getActiveSystemRolesForPersonDal } from '@/dal/positions'
import type { Database, DbClient } from '@/dal/types'
import type { ActiveRole, ParentOrgInfo } from '@/lib/context/org-context'
import type {
  ModuleRoles,
  Org,
  OrgMembership,
  Person,
  RoleType,
  StatusDefinition,
} from '@/lib/types/db'
import { resolveModuleRoles } from '@/lib/utils/permissions'
import { applyPlanFeatures } from '@/lib/utils/plan-features'
import type { EffectiveSettings } from '@/lib/utils/settings'

export type Group = {
  id: string
  organization_id: string
  name: string
  slug: string
  group_type: string | null
  features: Record<string, boolean>
  settings: Record<string, unknown>
  terminology: Record<string, string>
  is_primary: boolean
  logo_url: string | null
  created_at: string
}

export type GroupContextData = {
  parentOrg: ParentOrgInfo | null
  org: Org
  group: Group
  /** Feature keys the group's plan allows; null = not held to a plan (28.7) */
  planFeatures: string[] | null
  person: Person
  roles: ActiveRole[]
  allGroups: Array<{ group: Group; orgCode: string }>
  moduleRoles: ModuleRoles
  /** Offer the Oversight page: this group oversees another and the person is
   * one of its admins or (where allowed) current officers (18.4). */
  canSeeOversight: boolean
  isPlatformAdmin: boolean
  /** Resolved settings (group ?? overseer ?? national ?? platform, higher-tier
   * locks winning) — see lib/utils/settings.ts (16.2). */
  effectiveSettings: EffectiveSettings
}

// Per-request memo: the group layout and its page both load context during a
// single navigation — dedupe on slugs + user rather than client identity.
const requestMemo = cache(() => new Map<string, Promise<GroupContextData | null>>())

/**
 * Loads context for a group within an org under a parent.
 * URL: /[orgCode]/[groupSlug]/... (orgCode = organizations.code)
 *
 * Platform admins get a synthesized "Platform Admin" role for groups they
 * don't belong to, and may preview the UI as an officer or plain member via
 * the viewAs cookie — display/permission preview only; RLS still applies to
 * every query they make.
 */
export async function getGroupContext(
  supabase: DbClient,
  slugs: { orgCode: string; groupSlug: string },
  userId: string
): Promise<GroupContextData | null> {
  const cookieStore = await cookies()
  const viewAsCookie = cookieStore.get('viewAs')?.value ?? ''
  const viewAs = viewAsCookie === 'officer' || viewAsCookie === 'member' ? viewAsCookie : null

  const key = `${slugs.orgCode}|${slugs.groupSlug}|${userId}|${viewAs ?? ''}`
  const memo = requestMemo()
  const hit = memo.get(key)
  if (hit) return hit
  const pending = loadGroupContext(supabase, slugs, userId, viewAs)
  memo.set(key, pending)
  return pending
}

/** Synthetic role for platform-admin browsing and view-as previews. */
function virtualRole(groupId: string, accessLevel: 'full' | 'limited', name: string): ActiveRole {
  const full = accessLevel === 'full'
  return {
    membership: {
      id: `virtual-${accessLevel}`,
      group_id: groupId,
      person_id: 'virtual',
      role_type_id: null,
      status_id: null,
      chapter_email: null,
      joined_at: null,
      started_at: null,
      ended_at: null,
      notes: null,
    } as unknown as OrgMembership,
    roleType: {
      id: `virtual-role-${accessLevel}`,
      group_id: groupId,
      name,
      slug: `virtual-${accessLevel}`,
      access_level: accessLevel,
      description: null,
      color: null,
      display_order: null,
      is_default: false,
      can_vote: true,
      can_hold_office: full,
      can_attend_events: true,
      can_speak_at_meetings: true,
      can_view_roster: true,
      can_view_documents: true,
      can_view_financials: full,
      can_view_minutes: true,
      can_submit_expenses: full,
    } as unknown as RoleType,
    statusDefinition: {
      id: 'virtual-status-active',
      name: 'Active',
      slug: 'active',
      group_id: null,
      description: null,
      color: null,
      display_order: null,
      is_base: true,
    } as unknown as StatusDefinition,
  }
}

async function loadGroupContext(
  supabase: DbClient,
  slugs: { orgCode: string; groupSlug: string },
  userId: string,
  viewAs: 'officer' | 'member' | null = null
): Promise<GroupContextData | null> {
  // Independent lookups first: organization (by its address code), person,
  // platform-admin flag
  const [orgRes, personRes, adminRes] = await Promise.all([
    supabase.from('organizations').select('*').eq('code', slugs.orgCode).maybeSingle(),
    // Person (platform-level) — resolve via auth_user_id, not id
    supabase.from('persons').select('*').eq('auth_user_id', userId).maybeSingle(),
    supabase.rpc('is_platform_admin'),
  ])

  const org = orgRes.data as
    | (Database['public']['Tables']['organizations']['Row'] & { code: string })
    | null
  const person = personRes.data
  if (!org || !person) return null

  // National organization (none for an independent org) + the person's other groups
  const [parentOrgRes, allMembershipsRes] = await Promise.all([
    org.parent_organization_id
      ? supabase
          .from('parent_organizations')
          .select('id, name, slug, logo_url, primary_color, secondary_color, settings')
          .eq('id', org.parent_organization_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('group_memberships')
      .select('group_id, groups(*, organizations(code))')
      .eq('person_id', person.id)
      .is('ended_at', null),
  ])
  const parentOrg = parentOrgRes.data
  const parentOrgInfo: ParentOrgInfo | null = parentOrg
  const allMembershipRows = allMembershipsRes.data

  // Look up group
  const { data: group } = await supabase
    .from('groups')
    .select('*')
    .eq('organization_id', org.id)
    .eq('slug', slugs.groupSlug)
    .maybeSingle()
  if (!group) return null

  // Phase 28.7: what the group's plan leaves out is treated as switched off
  // everywhere the context is read. NULL = not held to a plan.
  const { data: planData } = await (supabase as unknown as SupabaseClient).rpc(
    'group_plan_features',
    { p_group_id: group.id }
  )
  const planFeatures = Array.isArray(planData) ? (planData as string[]) : null
  group.features = applyPlanFeatures(group.features as Record<string, boolean> | null, planFeatures)

  const isAdmin = adminRes.data === true

  // Active roles in this group
  const { data: membershipRows } = await supabase
    .from('group_memberships')
    .select('*, role_types(*), status_definitions(*)')
    .eq('person_id', person.id)
    .eq('group_id', group.id)
    .is('ended_at', null)

  if ((!membershipRows || membershipRows.length === 0) && !isAdmin) return null

  let roles: ActiveRole[] = (membershipRows ?? [])
    .map((row) => {
      const r = row as unknown as OrgMembership & {
        role_types: RoleType
        status_definitions: StatusDefinition
      }
      if (!r.role_types || !r.status_definitions) return null
      if (r.status_definitions.slug === 'expelled') return null
      const { role_types, status_definitions, ...membership } = r
      return {
        membership: membership as unknown as OrgMembership,
        roleType: role_types,
        statusDefinition: status_definitions,
      }
    })
    .filter((r): r is ActiveRole => r !== null)

  if (roles.length === 0 && !isAdmin) return null

  // All three settings tiers are in hand — resolve in parallel with the
  // module-role lookup below (no early returns may occur after this line,
  // or the promise would float)
  const settingsPromise = getOverseerTierDal(supabase, group.id).then((overseer) =>
    buildEffectiveSettingsDal(supabase, {
      groupSettings: (group.settings as Record<string, unknown> | null) ?? null,
      groupTerminology: (group.terminology as Record<string, unknown> | null) ?? null,
      parentSettings: (parentOrg?.settings as Record<string, unknown> | null) ?? null,
      overseerSettings: overseer?.settings ?? null,
    })
  )

  // Platform-admin affordances: browse any group; preview as officer/member.
  // Display + UI-permission preview only — RLS still governs data access.
  if (isAdmin) {
    if (viewAs === 'member') {
      roles = [virtualRole(group.id, 'limited', 'Member (view as)')]
    } else if (viewAs === 'officer') {
      roles = [virtualRole(group.id, 'full', 'Officer (view as)')]
    } else if (roles.length === 0) {
      roles = [virtualRole(group.id, 'full', 'Platform Admin')]
    }
  }

  // Module roles: rush chair, treasurer, house manager — resolved from
  // active position assignments in this group (Phase 9.2). Platform admins
  // with full access get all module roles; view-as member gets none.
  let moduleRoles: ModuleRoles
  if (isAdmin && viewAs !== 'member') {
    moduleRoles = { rush: true, treasurer: true, houseManager: true }
  } else {
    const systemRoleFlags = await getActiveSystemRolesForPersonDal(supabase, person.id, group.id)
    moduleRoles = resolveModuleRoles(systemRoleFlags)
  }

  const seenGroups = new Set<string>()
  const allGroups = (allMembershipRows ?? [])
    .filter((row) => {
      const gid = row.group_id
      if (seenGroups.has(gid)) return false
      seenGroups.add(gid)
      return true
    })
    .map((row) => {
      const g = row.groups as unknown as Group & { organizations: { code: string } | null }
      return { group: g as unknown as Group, orgCode: g.organizations?.code ?? '' }
    })

  const hasFullAccess = roles.some((r) => r.roleType.access_level === 'full')
  const [effectiveSettings, canSeeOversight] = await Promise.all([
    settingsPromise,
    canSeeOversightDal(supabase, group.id, person.id, hasFullAccess),
  ])

  return {
    parentOrg: parentOrgInfo,
    org: org as unknown as Org,
    group: group as unknown as Group,
    planFeatures,
    person: person as unknown as Person,
    roles,
    allGroups,
    moduleRoles,
    canSeeOversight,
    isPlatformAdmin: isAdmin,
    effectiveSettings,
  }
}
