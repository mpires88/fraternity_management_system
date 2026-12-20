import { SETTINGS_OVERSEER_TYPES } from '@/dal/platform-settings'
import { holdsCurrentPositionDal } from '@/dal/positions'
import type { DbClient, MutationResult } from '@/dal/types'
import { chapterName } from '@/lib/utils/group-names'
import {
  canViewOversight,
  effectiveOversightPermissions,
  type OversightAudience,
  type OversightPermission,
  oversightAudience,
} from '@/lib/utils/oversight'

/** A group this group oversees, with what it may see of it (Phase 18.4). */
export type OverseenGroup = {
  relationshipId: string
  groupId: string
  name: string
  organizationId: string
  /** "Oversees", "Advises", … */
  relationshipName: string
  audience: OversightAudience
  permissions: Record<OversightPermission, boolean>
  /** This kind of relationship lets the overseer set and lock settings (18.6) */
  canSetSettings: boolean
  /** Stored `group_relationships.settings`, for writes that must keep it */
  settings: unknown
}

/** The primary group reads "Epsilon Theta Chapter"; the organization name
 * comes back only when the database lets this person see it. */
function overseenName(group: { name: string; is_primary: boolean | null; organizations: unknown }) {
  const orgName = (group.organizations as { name: string } | null)?.name
  return group.is_primary && orgName ? chapterName(orgName, group.name) : group.name
}

/**
 * The active relationships in which `parentGroupId` is the overseeing side.
 * Readable by any member of that group (`group_relationships_select`); the
 * child group's name comes back only for people the database lets see it.
 */
export async function getOverseenGroupsDal(
  supabase: DbClient,
  parentGroupId: string
): Promise<OverseenGroup[]> {
  const { data: rels, error } = await supabase
    .from('group_relationships')
    .select('id, child_group_id, relationship_type_id, status, settings')
    .eq('parent_group_id', parentGroupId)
    .eq('status', 'active')
  if (error) throw new Error(`Failed to load relationships: ${error.message}`)
  if (!rels || rels.length === 0) return []

  const [{ data: types }, { data: groups }] = await Promise.all([
    supabase
      .from('org_relationship_types')
      .select('id, name, slug, default_permissions')
      .in('id', [...new Set(rels.map((r) => r.relationship_type_id))]),
    supabase
      .from('groups')
      .select('id, name, organization_id, is_primary, organizations(name)')
      .in(
        'id',
        rels.map((r) => r.child_group_id)
      ),
  ])
  const typeById = new Map((types ?? []).map((t) => [t.id, t]))
  const groupById = new Map((groups ?? []).map((g) => [g.id, g]))

  const out: OverseenGroup[] = []
  for (const r of rels) {
    const type = typeById.get(r.relationship_type_id)
    const group = groupById.get(r.child_group_id)
    // No group row = the database does not let this person see it
    if (!type || !group) continue
    out.push({
      relationshipId: r.id,
      groupId: group.id,
      name: overseenName(group),
      organizationId: group.organization_id,
      relationshipName: type.name,
      audience: oversightAudience(r.settings),
      permissions: effectiveOversightPermissions({
        status: r.status,
        typePermissions: type.default_permissions,
        settings: r.settings,
      }),
      canSetSettings: SETTINGS_OVERSEER_TYPES.includes(type.slug),
      settings: r.settings,
    })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Whether to offer this person the Oversight page for the group: it oversees
 * something, and they are an admin or (where the relationship allows) a
 * current officer. Predicts the database; RLS decides what actually loads.
 */
export async function canSeeOversightDal(
  supabase: DbClient,
  groupId: string,
  personId: string,
  isAdmin: boolean
): Promise<boolean> {
  const { data: rels } = await supabase
    .from('group_relationships')
    .select('status, settings')
    .eq('parent_group_id', groupId)
    .eq('status', 'active')
  if (!rels || rels.length === 0) return false
  if (isAdmin) return true
  if (!rels.some((r) => oversightAudience(r.settings) === 'officers')) return false
  const isOfficer = await holdsCurrentPositionDal(supabase, personId, groupId)
  return rels.some((r) => canViewOversight({ isAdmin, isOfficer }, r))
}

export type OversightMember = {
  membershipId: string
  personId: string
  name: string
  email: string | null
  role: string
  status: string
  statusSlug: string
}

/**
 * The overseen group's current roster — display fields only, never
 * `person_sensitive_details`. Empty unless the relationship grants
 * `can_view_members` (or `can_view_alumni`, which returns alumni only).
 */
export async function getOversightRosterDal(
  supabase: DbClient,
  childGroupId: string
): Promise<OversightMember[]> {
  const { data, error } = await supabase
    .from('group_memberships')
    .select(
      'id, person_id, persons(full_name, school_email), role_types(name), status_definitions(name, slug)'
    )
    .eq('group_id', childGroupId)
    .is('ended_at', null)
  if (error) throw new Error(`Failed to load the roster: ${error.message}`)

  return (data ?? [])
    .map((row) => {
      const person = row.persons as unknown as {
        full_name: string
        school_email: string | null
      } | null
      const role = row.role_types as unknown as { name: string } | null
      const status = row.status_definitions as unknown as { name: string; slug: string } | null
      return {
        membershipId: row.id,
        personId: row.person_id,
        name: person?.full_name ?? 'Unknown',
        email: person?.school_email ?? null,
        role: role?.name ?? '',
        status: status?.name ?? '',
        statusSlug: status?.slug ?? '',
      }
    })
    .filter((m) => m.statusSlug !== 'expelled')
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** The relationship, if `parentGroupId` is its overseeing side. */
export async function getOverseerRelationshipDal(
  supabase: DbClient,
  relationshipId: string,
  parentGroupId: string
): Promise<{
  id: string
  settings: unknown
  status: string | null
  canSetSettings: boolean
} | null> {
  const { data } = await supabase
    .from('group_relationships')
    .select('id, settings, status, relationship_type_id')
    .eq('id', relationshipId)
    .eq('parent_group_id', parentGroupId)
    .maybeSingle()
  if (!data) return null
  const { data: type } = await supabase
    .from('org_relationship_types')
    .select('slug')
    .eq('id', data.relationship_type_id)
    .maybeSingle()
  return {
    id: data.id,
    settings: data.settings,
    status: data.status,
    canSetSettings: !!type && SETTINGS_OVERSEER_TYPES.includes(type.slug),
  }
}

export async function updateRelationshipSettingsDal(
  supabase: DbClient,
  relationshipId: string,
  parentGroupId: string,
  settings: Record<string, unknown>
): Promise<MutationResult<{ id: string }>> {
  const { data, error } = await supabase
    .from('group_relationships')
    .update({ settings: settings as never })
    .eq('id', relationshipId)
    .eq('parent_group_id', parentGroupId)
    .select('id')
  if (error) return { success: false, error: error.message }
  // RLS matching 0 rows is not an error — say so instead of reporting success
  if (!data?.length)
    return { success: false, error: 'Relationship not found or not yours to change' }
  return { success: true, data: { id: data[0].id } }
}
