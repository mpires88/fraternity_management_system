import type { DbClient, MutationResult } from '@/dal/types'
import { groupRowName } from '@/lib/utils/group-names'

// ── Types ──────────────────────────────────────────────────────────────────

export type IssueKind = 'maintenance' | 'safety' | 'equipment' | 'operations' | 'other'
export type IssuePriority = 'low' | 'medium' | 'high' | 'emergency'
export type IssueStatus = 'open' | 'acknowledged' | 'in_progress' | 'resolved' | 'wont_fix'

export type IssueRow = {
  id: string
  group_id: string
  kind: IssueKind
  facility_id: string | null
  room_id: string | null
  location_note: string | null
  title: string
  description: string | null
  photo_paths: string[] | null
  priority: IssuePriority
  status: IssueStatus
  reported_by: string
  assigned_to: string | null
  escalated_to_group_id: string | null
  escalated_at: string | null
  escalated_by: string | null
  resolution_note: string | null
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export type IssueWithDetails = IssueRow & {
  reporter_name: string
  assignee_name: string | null
  facility_name: string | null
  room_name: string | null
  escalated_group_name: string | null
}

// ── Queries ────────────────────────────────────────────────────────────────

export async function getIssuesForGroupDal(
  supabase: DbClient,
  groupId: string,
  filters?: { kind?: string; status?: string; priority?: string }
): Promise<IssueWithDetails[]> {
  let query = supabase
    .from('issues')
    .select(
      `*,
       reporter:persons!issues_reported_by_fkey(full_name),
       assignee:persons!issues_assigned_to_fkey(full_name),
       facility:facilities(name),
       room:rooms(name),
       escalated_group:groups!issues_escalated_to_group_id_fkey(name, is_primary, organizations(name, legal_name))`
    )
    .or(`group_id.eq.${groupId},escalated_to_group_id.eq.${groupId}`)
    .order('created_at', { ascending: false })

  if (filters?.kind) query = query.eq('kind', filters.kind)
  if (filters?.status) query = query.eq('status', filters.status)
  if (filters?.priority) query = query.eq('priority', filters.priority)

  const { data } = await query
  if (!data) return []

  return data.map(mapIssueRow)
}

export async function getIssueByIdDal(
  supabase: DbClient,
  issueId: string
): Promise<IssueWithDetails | null> {
  const { data } = await supabase
    .from('issues')
    .select(
      `*,
       reporter:persons!issues_reported_by_fkey(full_name),
       assignee:persons!issues_assigned_to_fkey(full_name),
       facility:facilities(name),
       room:rooms(name),
       escalated_group:groups!issues_escalated_to_group_id_fkey(name, is_primary, organizations(name, legal_name))`
    )
    .eq('id', issueId)
    .maybeSingle()

  if (!data) return null
  return mapIssueRow(data)
}

function mapIssueRow(row: Record<string, unknown>): IssueWithDetails {
  const reporter = row.reporter as { full_name: string } | null
  const assignee = row.assignee as { full_name: string } | null
  const facility = row.facility as { name: string } | null
  const room = row.room as { name: string } | null
  const escalatedGroup = row.escalated_group as {
    name: string
    is_primary: boolean | null
    organizations: unknown
  } | null

  return {
    ...(row as unknown as IssueRow),
    reporter_name: reporter?.full_name ?? 'Unknown',
    assignee_name: assignee?.full_name ?? null,
    facility_name: facility?.name ?? null,
    room_name: room?.name ?? null,
    escalated_group_name: escalatedGroup ? groupRowName(escalatedGroup) : null,
  }
}

// ── Mutations ──────────────────────────────────────────────────────────────

export async function createIssueDal(
  supabase: DbClient,
  groupId: string,
  reportedBy: string,
  input: {
    kind: string
    title: string
    description?: string | null
    priority?: string
    facility_id?: string | null
    room_id?: string | null
    location_note?: string | null
    photo_paths?: string[] | null
  }
): Promise<string> {
  const { data, error } = await supabase
    .from('issues')
    .insert({
      group_id: groupId,
      reported_by: reportedBy,
      kind: input.kind,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? 'medium',
      facility_id: input.facility_id ?? null,
      room_id: input.room_id ?? null,
      location_note: input.location_note ?? null,
      photo_paths: input.photo_paths ?? null,
    })
    .select('id')
    .single()
  if (error) throw new Error(`Failed to create issue: ${error.message}`)
  return data.id
}

export async function updateIssueStatusDal(
  supabase: DbClient,
  issueId: string,
  status: string,
  resolutionNote?: string | null
): Promise<MutationResult<void>> {
  const updates: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  }
  if (['resolved', 'wont_fix'].includes(status)) {
    updates.resolved_at = new Date().toISOString()
    if (resolutionNote !== undefined) updates.resolution_note = resolutionNote
  }
  const { data, error } = await supabase
    .from('issues')
    .update(updates)
    .eq('id', issueId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Issue not found, or you cannot change its status' }
  return { success: true }
}

export async function assignIssueDal(
  supabase: DbClient,
  issueId: string,
  assignedTo: string | null
): Promise<MutationResult<void>> {
  const { data, error } = await supabase
    .from('issues')
    .update({ assigned_to: assignedTo, updated_at: new Date().toISOString() })
    .eq('id', issueId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'Issue not found, or you cannot assign it' }
  return { success: true }
}

export async function escalateIssueDal(
  supabase: DbClient,
  issueId: string,
  escalatedToGroupId: string,
  escalatedBy: string
): Promise<MutationResult<void>> {
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('issues')
    .update({
      escalated_to_group_id: escalatedToGroupId,
      escalated_at: now,
      escalated_by: escalatedBy,
      updated_at: now,
    })
    .eq('id', issueId)
    .is('escalated_to_group_id', null)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Issue was already escalated, or you cannot escalate it' }
  return { success: true }
}

export async function deleteIssueDal(
  supabase: DbClient,
  issueId: string
): Promise<MutationResult<void>> {
  const { data, error } = await supabase.from('issues').delete().eq('id', issueId).select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'Issue not found, or you cannot delete it' }
  return { success: true }
}

// ── Helpers ────────────────────────────────────────────────────────────────

export async function getIssueOwnerDal(
  supabase: DbClient,
  issueId: string
): Promise<{
  reported_by: string
  group_id: string
  status: string
  assigned_to: string | null
  escalated_to_group_id: string | null
} | null> {
  const { data } = await supabase
    .from('issues')
    .select('reported_by, group_id, status, assigned_to, escalated_to_group_id')
    .eq('id', issueId)
    .maybeSingle()
  return data
}

export async function getOverseeingGroupDal(
  supabase: DbClient,
  groupId: string
): Promise<{ id: string; name: string } | null> {
  // Only the 'oversees' edge routes escalations — an advisory board's
  // 'advises' relationship must not receive them
  const { data } = await supabase
    .from('group_relationships')
    .select(
      `parent_group:groups!group_relationships_parent_group_id_fkey(id, name),
       relationship_type:org_relationship_types!inner(slug)`
    )
    .eq('child_group_id', groupId)
    .eq('status', 'active')
    .eq('relationship_type.slug', 'oversees')
    .limit(1)
    .maybeSingle()

  if (!data) return null
  const parent = data.parent_group as unknown as { id: string; name: string } | null
  return parent
}

const ISSUE_PHOTOS_BUCKET = 'issue-photos'
const SIGNED_URL_TTL_SECONDS = 60 * 60 // 1 hour

/** Signed display URLs for issue photos, keyed by path (private bucket;
 * storage RLS scopes reads to the uploader + both groups in the flow). */
export async function resolveIssuePhotoUrlsDal(
  supabase: DbClient,
  paths: string[]
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))]
  if (unique.length === 0) return {}
  const { data } = await supabase.storage
    .from(ISSUE_PHOTOS_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_TTL_SECONDS)
  const out: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl
  }
  return out
}

export async function getFacilitiesForOrgDal(
  supabase: DbClient,
  organizationId: string
): Promise<Array<{ id: string; name: string }>> {
  const { data } = await supabase
    .from('facilities')
    .select('id, name')
    .eq('organization_id', organizationId)
    .order('name')
  return (data ?? []) as Array<{ id: string; name: string }>
}

export async function getRoomsForFacilityDal(
  supabase: DbClient,
  facilityId: string
): Promise<Array<{ id: string; name: string }>> {
  const { data } = await supabase
    .from('rooms')
    .select('id, name')
    .eq('facility_id', facilityId)
    .order('name')
  return (data ?? []) as Array<{ id: string; name: string }>
}

/**
 * The first of the candidate groups the person has a current membership in.
 * Pass the SERVICE-ROLE client: the actor cannot read another group's roster.
 */
export async function findMemberGroupAmongDal(
  admin: DbClient,
  personId: string,
  groupIds: string[]
): Promise<string | null> {
  if (groupIds.length === 0) return null
  const { data } = await admin
    .from('group_memberships')
    .select('group_id')
    .eq('person_id', personId)
    .in('group_id', groupIds)
    .is('ended_at', null)
    .limit(1)
    .maybeSingle()
  return data?.group_id ?? null
}

export async function getGroupNameDal(supabase: DbClient, groupId: string): Promise<string | null> {
  const { data } = await supabase
    .from('groups')
    .select('name, is_primary, organizations(name, legal_name)')
    .eq('id', groupId)
    .maybeSingle()
  return data ? groupRowName(data) : null
}

/** Name and phone of the given people, sorted by name (for "who to call"). */
export async function getPersonContactsDal(
  supabase: DbClient,
  personIds: string[]
): Promise<Array<{ id: string; name: string; phone: string | null }>> {
  if (personIds.length === 0) return []
  const { data } = await supabase
    .from('persons')
    .select('id, full_name, phone')
    .in('id', personIds)
    .order('full_name')
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.full_name,
    phone: p.phone?.trim() || null,
  }))
}
