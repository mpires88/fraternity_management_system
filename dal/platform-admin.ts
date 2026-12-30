import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import type { Json } from '@/lib/supabase/types'
import { type EmailMatch, exactEmailMatches } from '@/lib/utils/advisory-admin'
import { escapeLikePattern } from '@/lib/utils/like-pattern'
import { mergeNationalSettingsSections, type NationalSettingsSections } from '@/lib/utils/settings'

export type ParentOrgRow = {
  id: string
  name: string
  abbreviation: string | null
  slug: string
  org_type: string
  logo_url: string | null
  website: string | null
  founded_year: number | null
  primary_color: string | null
  secondary_color: string | null
  status: string | null
  settings: Record<string, unknown> | null
}

export type OrgRow = {
  id: string
  name: string
  slug: string
  org_type: string
  parent_organization_id: string | null
  parent_organizations: { name: string; slug: string } | null
}

export type PlatformAdminRow = {
  id: string
  email: string
  created_at: string
}

export async function listParentOrgs(supabase: DbClient): Promise<ParentOrgRow[]> {
  const { data } = await supabase.from('parent_organizations').select('*').order('name')
  return (data ?? []) as ParentOrgRow[]
}

export async function getParentOrg(supabase: DbClient, id: string): Promise<ParentOrgRow | null> {
  const { data } = await supabase.from('parent_organizations').select('*').eq('id', id).single()
  return (data as ParentOrgRow) ?? null
}

export type UpdateParentOrgInput = {
  name?: string
  abbreviation?: string | null
  primary_color?: string | null
  secondary_color?: string | null
  logo_url?: string | null
  website?: string | null
}

export async function updateParentOrgDal(
  supabase: DbClient,
  id: string,
  input: UpdateParentOrgInput
): Promise<ParentOrgRow | null> {
  const { data } = await supabase
    .from('parent_organizations')
    .update(input)
    .eq('id', id)
    .select()
    .single()
  return (data as ParentOrgRow) ?? null
}

/**
 * Replaces the managed settings sections (terminology / governance /
 * features_default / locked) on a national org, preserving unmanaged
 * top-level keys (rush's legacy bid_vote_threshold). Read-merge-write: no
 * server-side jsonb merge without a dedicated RPC; concurrent edits of the
 * SAME national's settings are a platform-admin-only surface, last save
 * wins. The row-changed check catches RLS no-ops (recurring finding #1).
 */
export async function updateParentOrgSettingsDal(
  supabase: DbClient,
  id: string,
  sections: NationalSettingsSections
): Promise<MutationResult<void>> {
  const { data: current, error: readError } = await supabase
    .from('parent_organizations')
    .select('settings')
    .eq('id', id)
    .single()
  if (readError) return { success: false, error: readError.message }

  const merged = mergeNationalSettingsSections(
    (current.settings as Record<string, unknown> | null) ?? null,
    sections
  )

  const { data, error } = await supabase
    .from('parent_organizations')
    .update({ settings: merged as NonNullable<Json> })
    .eq('id', id)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'Organization not found' }
  return { success: true }
}

export type NationalOrgTemplateRow = {
  id: string
  display_name: string
  chapter_type: string
  is_default: boolean | null
  term_structure: string | null
}

export async function listNationalOrgTemplatesDal(
  supabase: DbClient,
  parentOrgId: string
): Promise<NationalOrgTemplateRow[]> {
  const { data } = await supabase
    .from('national_org_templates')
    .select('id, display_name, chapter_type, is_default, term_structure')
    .eq('parent_organization_id', parentOrgId)
    .order('display_name')
  return (data ?? []) as NationalOrgTemplateRow[]
}

export async function listOrganizations(supabase: DbClient): Promise<OrgRow[]> {
  const { data } = await supabase
    .from('organizations')
    .select('id, name, slug, org_type, parent_organization_id, parent_organizations(name, slug)')
    .order('name')
  return (data ?? []) as OrgRow[]
}

export async function listPlatformAdmins(supabase: DbClient): Promise<PlatformAdminRow[]> {
  const { data } = await supabase.from('platform_admins').select('*').order('email')
  return (data ?? []) as PlatformAdminRow[]
}

export type AccountMatch = { auth_user_id: string; full_name: string }

/**
 * Accounts whose personal or school email equals `email` (case-insensitive,
 * wildcards escaped — an ilike with a raw `_` matched the WRONG person).
 * Returns up to 2 rows so the caller can detect ambiguity. Callers pass the
 * service-role client: an actor's RLS can't read arbitrary persons rows.
 */
export async function findAccountsByEmailDal(
  supabase: DbClient,
  email: string
): Promise<AccountMatch[]> {
  // PostgREST parses .or() on commas/parens — a value containing them could
  // splice in extra filter branches. Zod validates upstream; guard anyway.
  if (/[,()\s]/.test(email)) return []
  const pattern = escapeLikePattern(email)
  const { data } = await supabase
    .from('persons')
    .select('auth_user_id, full_name')
    .not('auth_user_id', 'is', null)
    .or(`personal_email.ilike.${pattern},school_email.ilike.${pattern}`)
    .limit(2)
  return (data ?? []) as AccountMatch[]
}

export async function insertPlatformAdminDal(
  supabase: DbClient,
  authUserId: string,
  email: string
): Promise<MutationResult<void>> {
  const { error } = await supabase.from('platform_admins').insert({ id: authUserId, email })
  if (error) {
    if (error.code === '23505')
      return { success: false, error: 'That person is already a platform admin' }
    return { success: false, error: error.message }
  }
  return { success: true }
}

export async function deletePlatformAdminDal(
  supabase: DbClient,
  adminId: string
): Promise<MutationResult<void>> {
  const { data, error } = await supabase
    .from('platform_admins')
    .delete()
    .eq('id', adminId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'Admin not found, or not yours to remove' }
  return { success: true }
}

// ── Tenant onboarding (16.4) ──────────────────────────────────────────────

export type CreateParentOrgInput = {
  name: string
  slug: string
  primary_color?: string | null
  secondary_color?: string | null
}

export async function createParentOrgDal(
  supabase: DbClient,
  input: CreateParentOrgInput
): Promise<MutationResult<{ id: string }>> {
  const { data, error } = await supabase
    .from('parent_organizations')
    .insert({
      name: input.name.trim(),
      slug: input.slug,
      org_type: 'fraternity',
      primary_color: input.primary_color ?? null,
      secondary_color: input.secondary_color ?? null,
    })
    .select('id')
    .single()
  if (error) {
    if (error.code === '23505') return { success: false, error: 'That slug is already taken' }
    return { success: false, error: error.message }
  }
  return { success: true, data: { id: data.id } }
}

export type ProvisionChapterInput = {
  parent_org_id: string
  org_name: string
  org_slug: string
  university_id: string | null
  group_name: string
  group_slug: string
  term_name: string
  term_starts: string
  term_ends: string
  admin_email: string
  admin_name: string
}

export type ProvisionResult = {
  organization_id: string
  group_id: string
  term_id: string
  claim_token: string
}

export async function provisionChapterDal(
  supabase: DbClient,
  input: ProvisionChapterInput
): Promise<MutationResult<ProvisionResult>> {
  const { data, error } = await supabase.rpc('provision_chapter', {
    p_parent_org_id: input.parent_org_id,
    p_org_name: input.org_name,
    p_org_slug: input.org_slug,
    // Must be an explicit null — an omitted key changes the RPC signature
    // PostgREST looks up. The generated arg type is non-nullable (the SQL
    // param is a plain uuid); the function handles null fine.
    p_university_id: (input.university_id ?? null) as string,
    p_group_name: input.group_name,
    p_group_slug: input.group_slug,
    p_term_name: input.term_name,
    p_term_starts: input.term_starts,
    p_term_ends: input.term_ends,
    p_admin_email: input.admin_email,
    p_admin_name: input.admin_name,
  })
  if (error) {
    // organizations.slug is globally unique — do not claim the conflict is
    // scoped to this national (a cross-national collision reads the same)
    if (error.code === '23505')
      return {
        success: false,
        error: 'That organization slug is already taken (slugs are unique platform-wide)',
      }
    return { success: false, error: error.message }
  }
  return { success: true, data: data as unknown as ProvisionResult }
}

export type ProvisionAdvisoryGroupInput = {
  organization_id: string
  group_name: string
  group_slug: string
  kind_id: string
  active: boolean
  admin_email: string
  admin_name: string
}

export type ProvisionAdvisoryGroupResult = {
  group_id: string
  relationship_id: string
  admin_was_existing: boolean
  /** null when the admin already has an account — nothing to claim */
  claim_token: string | null
}

/** 18.7: an advisory group beside a chapter, with its relationship — atomic. */
export async function provisionAdvisoryGroupDal(
  supabase: DbClient,
  input: ProvisionAdvisoryGroupInput
): Promise<MutationResult<ProvisionAdvisoryGroupResult>> {
  // provision_group_of_kind is not in the generated types until `npm run types:db`
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(
    'provision_group_of_kind',
    {
      p_organization_id: input.organization_id,
      p_kind_id: input.kind_id,
      p_group_name: input.group_name,
      p_group_slug: input.group_slug,
      p_active: input.active,
      p_admin_email: input.admin_email,
      p_admin_name: input.admin_name,
    }
  )
  if (error) {
    if (error.code === '23505')
      return {
        success: false,
        error: 'That did not save — the slug is already used by another group of this chapter',
      }
    return { success: false, error: error.message }
  }
  return { success: true, data: data as unknown as ProvisionAdvisoryGroupResult }
}

/**
 * The people `provision_advisory_group` would match for this email (exact,
 * case-insensitive, personal or school address), with the groups they are in
 * so the platform admin can tell who it is. Reads across every tenant: pass
 * the service-role client, and only after asserting platform admin.
 */
export async function findPersonsByEmailDal(
  service: DbClient,
  email: string
): Promise<EmailMatch[]> {
  // Same guard as findAccountsByEmailDal: .or() parses commas and parens
  const wanted = email.trim()
  if (/[,()\s]/.test(wanted)) return []
  const pattern = escapeLikePattern(wanted)
  const { data: rows, error } = await service
    .from('persons')
    .select('id, full_name, personal_email, school_email, auth_user_id')
    .or(`personal_email.ilike.${pattern},school_email.ilike.${pattern}`)
    .limit(20)
  if (error) throw new Error(`person lookup failed: ${error.message}`)
  const persons = exactEmailMatches(rows ?? [], email)
  if (persons.length === 0) return []

  const { data: memberships } = await service
    .from('group_memberships')
    .select('person_id, groups(name)')
    .in(
      'person_id',
      persons.map((p) => p.id)
    )
    .is('ended_at', null)
  const groupsByPerson = new Map<string, Set<string>>()
  for (const m of memberships ?? []) {
    const name = (m.groups as { name: string } | null)?.name
    if (!name) continue
    const set = groupsByPerson.get(m.person_id) ?? new Set<string>()
    set.add(name)
    groupsByPerson.set(m.person_id, set)
  }

  return persons.map((p) => ({
    person_id: p.id,
    full_name: p.full_name,
    has_account: p.auth_user_id != null,
    groups: [...(groupsByPerson.get(p.id) ?? [])].sort(),
  }))
}

// ── Group relationships (platform admin) ──────────────────────────────────

export type GroupRelationshipRow = {
  id: string
  status: string | null
  created_at: string | null
  typeName: string
  typeSlug: string
  parentName: string
  childName: string
  /** The organization the overseen (child) group belongs to */
  organizationName: string
}

type RelatedGroup = { name: string; organizations: { name: string } | null } | null

/**
 * Every relationship on the platform, for the platform-admin screen. Reads
 * with the caller's own client: `group_relationships_platform_admin_select`
 * and `groups_platform_admin_select` show a platform admin all of them.
 */
export async function listGroupRelationshipsDal(
  supabase: DbClient
): Promise<GroupRelationshipRow[]> {
  const { data, error } = await supabase
    .from('group_relationships')
    .select(
      'id, status, created_at, org_relationship_types(name, slug), parent:groups!group_relationships_parent_group_id_fkey(name, organizations(name)), child:groups!group_relationships_child_group_id_fkey(name, organizations(name))'
    )
  if (error) throw new Error(`relationships read failed: ${error.message}`)
  return (data ?? [])
    .map((row) => {
      const type = row.org_relationship_types as { name: string; slug: string } | null
      const parent = row.parent as unknown as RelatedGroup
      const child = row.child as unknown as RelatedGroup
      return {
        id: row.id,
        status: row.status,
        created_at: row.created_at,
        typeName: type?.name ?? 'Related to',
        typeSlug: type?.slug ?? '',
        parentName: parent?.name ?? 'Unknown group',
        childName: child?.name ?? 'Unknown group',
        organizationName: child?.organizations?.name ?? parent?.organizations?.name ?? '—',
      }
    })
    .sort(
      (a, b) =>
        a.organizationName.localeCompare(b.organizationName) ||
        a.parentName.localeCompare(b.parentName)
    )
}

/**
 * Moves a relationship to a status it is not already in, and verifies a row
 * changed: RLS or a stale screen matching no row is reported, not passed off
 * as success.
 */
export async function setRelationshipStatusDal(
  supabase: DbClient,
  relationshipId: string,
  to: 'active' | 'rejected'
): Promise<MutationResult<{ id: string }>> {
  const { data, error } = await supabase
    .from('group_relationships')
    .update({ status: to })
    .eq('id', relationshipId)
    .neq('status', to)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return {
      success: false,
      error: 'Nothing changed — the relationship is already in that state, or no longer exists',
    }
  return { success: true, data: { id: data[0].id } }
}

export async function deleteRelationshipDal(
  supabase: DbClient,
  relationshipId: string
): Promise<MutationResult<{ id: string }>> {
  const { data, error } = await supabase
    .from('group_relationships')
    .delete()
    .eq('id', relationshipId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Nothing was removed — the relationship no longer exists' }
  return { success: true, data: { id: data[0].id } }
}

export type RelationshipTypeRow = {
  slug: string
  name: string
  description: string | null
}

export async function listRelationshipTypesDal(supabase: DbClient): Promise<RelationshipTypeRow[]> {
  const { data } = await supabase
    .from('org_relationship_types')
    .select('slug, name, description')
    .order('name')
  return data ?? []
}

export async function listUniversitiesDal(
  supabase: DbClient
): Promise<{ id: string; name: string }[]> {
  const { data } = await supabase.from('universities').select('id, name').order('name')
  return data ?? []
}

// ── Facilities ────────────────────────────────────────────────────────────

export type FacilityRow = {
  id: string
  name: string
  street_address: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  capacity: number | null
  floors: number | null
  is_active: boolean
  acquired_date: string | null
  vacated_date: string | null
  photo_url: string | null
  notes: string | null
  organization_id: string
  managed_by_group_id: string | null
  organizations: { name: string } | null
  groups: { name: string } | null
}

export type RoomRow = {
  id: string
  name: string
  room_number: string | null
  nickname: string | null
  type: string | null
  floor: string | null
  capacity: number | null
  ideal_capacity: number | null
  square_footage: number | null
  beds: number | null
  is_active: boolean | null
  description: string | null
  floor_plan_use: string | null
}

export async function listFacilitiesDal(supabase: DbClient): Promise<FacilityRow[]> {
  const { data } = await supabase
    .from('facilities')
    .select('*, organizations(name), groups(name)')
    .order('is_active', { ascending: false })
    .order('name')
  return (data ?? []) as FacilityRow[]
}

export async function getRoomsForFacilityDal(
  supabase: DbClient,
  facilityId: string
): Promise<RoomRow[]> {
  const { data } = await supabase
    .from('rooms')
    .select(
      'id, name, room_number, nickname, type, floor, capacity, ideal_capacity, square_footage, beds, is_active, description, floor_plan_use'
    )
    .eq('facility_id', facilityId)
    .order('floor')
    .order('room_number')
  return (data ?? []) as RoomRow[]
}

export async function getPlatformStats(supabase: DbClient) {
  const [parentOrgs, orgs, groups, persons] = await Promise.all([
    supabase.from('parent_organizations').select('id', { count: 'exact', head: true }),
    supabase.from('organizations').select('id', { count: 'exact', head: true }),
    supabase.from('groups').select('id', { count: 'exact', head: true }),
    supabase.from('persons').select('id', { count: 'exact', head: true }),
  ])
  return {
    parentOrgs: parentOrgs.count ?? 0,
    organizations: orgs.count ?? 0,
    groups: groups.count ?? 0,
    persons: persons.count ?? 0,
  }
}

export type OrgSwitcherOrg = {
  id: string
  name: string
  slug: string
  /** Address code: first URL segment */
  code: string
  groups: { id: string; name: string; slug: string }[]
}

/** Every organization with its groups (primary first) for the admin switcher. */
export async function getOrgSwitcherDataDal(supabase: DbClient): Promise<OrgSwitcherOrg[]> {
  const [{ data: orgs }, { data: groups }] = await Promise.all([
    supabase.from('organizations').select('id, name, slug, code').order('name'),
    supabase.from('groups').select('id, name, slug, organization_id, is_primary'),
  ])

  return ((orgs ?? []) as { id: string; name: string; slug: string; code: string }[]).map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    code: o.code,
    groups: (groups ?? [])
      .filter((g) => g.organization_id === o.id)
      .sort((a, b) => Number(b.is_primary ?? false) - Number(a.is_primary ?? false))
      .map((g) => ({ id: g.id, name: g.name, slug: g.slug })),
  }))
}
