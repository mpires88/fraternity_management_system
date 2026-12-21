import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { RateDetail, RateSummaryRow } from '@/lib/utils/attendance-rate'
import {
  missingDetail,
  type ReadinessAssignment,
  type ReadinessRequirement,
  type UnfinishedItem,
} from '@/lib/utils/readiness'
import type { EntryConfirmation } from '@/lib/utils/requirement-entries'
import type { RequirementStage } from '@/lib/utils/requirement-stage'
import { groupOwnCandidatesCountAsActive, groupOwnFixWindowHours } from '@/lib/utils/settings'

/**
 * `requirements.audience_status_ids` comes from migration 20261221000004 and
 * is not in the generated types until `npm run types:db` is re-run.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

export type RequirementRow = {
  id: string
  title: string
  description: string | null
  kind: string
  due_at: string | null
  occurs_at: string | null
  amount_cents: number | null
  quota_target: number | null
  quota_unit: string | null
  requires_verification: boolean
  /** Who confirms each logged entry (Phase 20.7). */
  entry_confirmation: EntryConfirmation
  /** With a named member: each person counts once. */
  count_each_person_once: boolean
  /** Attendance rate: the category whose events count; null = all. */
  rate_category_id: string | null
  assign_to: string
  audience_role_type_ids: string[] | null
  audience_status_ids: string[] | null
  audience_position_ids: string[] | null
  audience_subgroup_ids: string[] | null
  is_active: boolean
  /** draft: members do not see it. published: locked (Phase 20.5a). */
  stage: RequirementStage
  published_at: string | null
  /** Why it was added after the term's other requirements were published. */
  late_reason: string | null
  term_id: string
  created_by: string
  created_at: string
  total_assignments: number
  completed_assignments: number
}

export type AssignmentRow = {
  id: string
  requirement_id: string
  person_id: string
  status: string
  progress: number
  completed_at: string | null
  /** For an excused row this is the recorded reason. */
  note: string | null
  /** Who confirmed, marked or excused it — null until an officer acts. */
  verified_by_name: string | null
  requirement: {
    id: string
    title: string
    kind: string
    due_at: string | null
    occurs_at: string | null
    amount_cents: number | null
    quota_target: number | null
    quota_unit: string | null
    requires_verification: boolean
    entry_confirmation: EntryConfirmation
    count_each_person_once: boolean
  }
}

export type RequirementDetailRow = {
  id: string
  person_id: string
  person_name: string
  status: string
  progress: number
  completed_at: string | null
  verified_by: string | null
  /** Who confirmed, marked or excused it — null until an officer acts. */
  verified_by_name: string | null
  note: string | null
  /**
   * Set when the person left the audience before finishing: the item stays
   * as it was but no longer counts (migration 20261221000005).
   */
  voided_at: string | null
}

type StageColumns = {
  stage: RequirementStage
  published_at: string | null
  late_reason: string | null
  entry_confirmation: EntryConfirmation
  count_each_person_once: boolean
  rate_category_id: string | null
}

/** Columns from migrations 20261221000007 and …13, not in the generated types yet. */
function stageColumns(row: unknown): StageColumns {
  const r = row as Partial<StageColumns>
  return {
    stage: r.stage === 'draft' ? 'draft' : 'published',
    published_at: r.published_at ?? null,
    late_reason: r.late_reason ?? null,
    entry_confirmation:
      r.entry_confirmation === 'none' || r.entry_confirmation === 'named_member'
        ? r.entry_confirmation
        : 'runners',
    count_each_person_once: r.count_each_person_once ?? false,
    rate_category_id: r.rate_category_id ?? null,
  }
}

/** The requirement as an assignment row carries it. */
function assignmentRequirement(row: unknown): AssignmentRow['requirement'] {
  const r = row as AssignmentRow['requirement']
  const extra = stageColumns(row)
  return {
    ...r,
    entry_confirmation: extra.entry_confirmation,
    count_each_person_once: extra.count_each_person_once,
  }
}

export async function getRequirementsForGroup(
  supabase: DbClient,
  groupId: string,
  termId: string
): Promise<RequirementRow[]> {
  const { data: requirements } = await supabase
    .from('requirements')
    .select('*')
    .eq('group_id', groupId)
    .eq('term_id', termId)
    .order('created_at', { ascending: false })

  if (!requirements || requirements.length === 0) return []

  const reqIds = requirements.map((r) => r.id)

  // Void items (the person left the audience) do not count either way.
  const { data: assignments } = await untyped(supabase)
    .from('requirement_assignments')
    .select('requirement_id, status')
    .in('requirement_id', reqIds)
    .is('voided_at', null)

  const counts: Record<string, { total: number; completed: number }> = {}
  for (const a of (assignments ?? []) as { requirement_id: string; status: string }[]) {
    if (!counts[a.requirement_id]) counts[a.requirement_id] = { total: 0, completed: 0 }
    counts[a.requirement_id].total++
    if (a.status === 'complete' || a.status === 'waived') counts[a.requirement_id].completed++
  }

  return requirements.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    kind: r.kind,
    due_at: r.due_at,
    occurs_at: r.occurs_at,
    amount_cents: r.amount_cents,
    quota_target: r.quota_target,
    quota_unit: r.quota_unit,
    requires_verification: r.requires_verification,
    assign_to: r.assign_to,
    audience_role_type_ids: r.audience_role_type_ids,
    audience_status_ids:
      (r as { audience_status_ids?: string[] | null }).audience_status_ids ?? null,
    audience_position_ids: r.audience_position_ids,
    audience_subgroup_ids: r.audience_subgroup_ids,
    is_active: r.is_active,
    ...stageColumns(r),
    term_id: r.term_id,
    created_by: r.created_by,
    created_at: r.created_at,
    total_assignments: counts[r.id]?.total ?? 0,
    completed_assignments: counts[r.id]?.completed ?? 0,
  }))
}

/** The untyped read of one of the viewer's assignments. */
type MyAssignmentRecord = {
  id: string
  requirement_id: string
  person_id: string
  status: string | null
  progress: number | null
  completed_at: string | null
  note: string | null
  verifier: { full_name: string } | null
  requirements: unknown
}

export async function getMyAssignments(
  supabase: DbClient,
  personId: string,
  termId: string
): Promise<AssignmentRow[]> {
  const { data: found } = await untyped(supabase)
    .from('requirement_assignments')
    .select(
      'id, requirement_id, person_id, status, progress, completed_at, note, verifier:persons!requirement_assignments_verified_by_fkey(full_name), requirements!inner(id, title, kind, due_at, occurs_at, amount_cents, quota_target, quota_unit, requires_verification, entry_confirmation, count_each_person_once)'
    )
    .eq('person_id', personId)
    .eq('requirements.term_id', termId)
    .is('voided_at', null)
    .order('created_at', { ascending: true })

  const data = found as MyAssignmentRecord[] | null
  if (!data) return []

  return data.map((row) => ({
    id: row.id,
    requirement_id: row.requirement_id,
    person_id: row.person_id,
    status: row.status ?? 'pending',
    progress: row.progress ?? 0,
    completed_at: row.completed_at,
    note: row.note,
    verified_by_name: row.verifier?.full_name ?? null,
    requirement: assignmentRequirement(row.requirements),
  }))
}

/** The viewer's own assignment for one requirement, or null when it isn't assigned to them. */
export async function getMyAssignmentForRequirement(
  supabase: DbClient,
  personId: string,
  requirementId: string
): Promise<AssignmentRow | null> {
  const { data: found } = await untyped(supabase)
    .from('requirement_assignments')
    .select(
      'id, requirement_id, person_id, status, progress, completed_at, note, verifier:persons!requirement_assignments_verified_by_fkey(full_name), requirements!inner(id, title, kind, due_at, occurs_at, amount_cents, quota_target, quota_unit, requires_verification, entry_confirmation, count_each_person_once)'
    )
    .eq('person_id', personId)
    .eq('requirement_id', requirementId)
    .maybeSingle()

  const row = found as MyAssignmentRecord | null
  if (!row) return null

  return {
    id: row.id,
    requirement_id: row.requirement_id,
    person_id: row.person_id,
    status: row.status ?? 'pending',
    progress: row.progress ?? 0,
    completed_at: row.completed_at,
    note: row.note,
    verified_by_name: row.verifier?.full_name ?? null,
    requirement: assignmentRequirement(row.requirements),
  }
}

export async function getRequirementById(supabase: DbClient, requirementId: string) {
  const { data } = await supabase.from('requirements').select('*').eq('id', requirementId).single()
  if (!data) return null
  // Not in the generated types yet (see `untyped` above); `*` returns it.
  const audienceStatusIds =
    (data as { audience_status_ids?: string[] | null }).audience_status_ids ?? null
  return { ...data, audience_status_ids: audienceStatusIds, ...stageColumns(data) }
}

export async function getRequirementDetail(
  supabase: DbClient,
  requirementId: string
): Promise<RequirementDetailRow[]> {
  const { data } = await supabase
    .from('requirement_assignments')
    .select(
      '*, persons!requirement_assignments_person_id_fkey(full_name), verifier:persons!requirement_assignments_verified_by_fkey(full_name)'
    )
    .eq('requirement_id', requirementId)
    .order('created_at', { ascending: true })

  if (!data) return []

  return data.map((row) => ({
    id: row.id,
    person_id: row.person_id,
    person_name: (row.persons as { full_name: string })?.full_name ?? 'Unknown',
    status: row.status ?? 'pending',
    progress: row.progress ?? 0,
    completed_at: row.completed_at,
    verified_by: row.verified_by,
    verified_by_name: (row.verifier as { full_name: string } | null)?.full_name ?? null,
    note: row.note,
    // Not in the generated types yet (see `untyped` above); `*` returns it.
    voided_at: (row as { voided_at?: string | null }).voided_at ?? null,
  }))
}

export async function createRequirementDal(
  supabase: DbClient,
  groupId: string,
  createdBy: string,
  input: {
    title: string
    description?: string | null
    kind: string
    due_at?: string | null
    occurs_at?: string | null
    amount_cents?: number | null
    quota_target?: number | null
    quota_unit?: string | null
    requires_verification?: boolean
    entry_confirmation?: EntryConfirmation
    count_each_person_once?: boolean
    rate_category_id?: string | null
    assign_to: string
    audience_role_type_ids?: string[] | null
    audience_status_ids?: string[] | null
    audience_position_ids?: string[] | null
    audience_subgroup_ids?: string[] | null
    term_id: string
    /** Left out = published at once (requirements the system makes itself). */
    stage?: RequirementStage
  }
): Promise<string> {
  const { data, error } = await untyped(supabase)
    .from('requirements')
    .insert({
      group_id: groupId,
      created_by: createdBy,
      title: input.title,
      description: input.description ?? null,
      kind: input.kind,
      due_at: input.due_at ?? null,
      occurs_at: input.occurs_at ?? null,
      amount_cents: input.amount_cents ?? null,
      quota_target: input.quota_target ?? null,
      quota_unit: input.quota_unit ?? null,
      requires_verification: input.requires_verification ?? false,
      entry_confirmation: input.entry_confirmation ?? 'runners',
      count_each_person_once:
        input.entry_confirmation === 'named_member' && (input.count_each_person_once ?? false),
      rate_category_id: input.kind === 'attendance_rate' ? (input.rate_category_id ?? null) : null,
      assign_to: input.assign_to,
      audience_role_type_ids: input.audience_role_type_ids ?? null,
      audience_status_ids: input.audience_status_ids ?? null,
      audience_position_ids: input.audience_position_ids ?? null,
      audience_subgroup_ids: input.audience_subgroup_ids ?? null,
      term_id: input.term_id,
      stage: input.stage ?? 'published',
    })
    .select('id')
    .single()

  if (error || !data) throw new UserFacingError(error?.message ?? 'Failed to create requirement')
  return (data as { id: string }).id
}

export async function updateRequirementDal(
  supabase: DbClient,
  id: string,
  input: {
    title?: string
    description?: string | null
    due_at?: string | null
    occurs_at?: string | null
    amount_cents?: number | null
    quota_target?: number | null
    quota_unit?: string | null
    requires_verification?: boolean
    /** How entries are confirmed: only while it is a draft or being fixed. */
    entry_confirmation?: EntryConfirmation
    count_each_person_once?: boolean
    rate_category_id?: string | null
    /** Who it is for: only while it is a draft (the database refuses later). */
    assign_to?: string
    audience_role_type_ids?: string[] | null
    audience_status_ids?: string[] | null
    audience_position_ids?: string[] | null
    audience_subgroup_ids?: string[] | null
  }
): Promise<void> {
  const { error } = await untyped(supabase)
    .from('requirements')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new UserFacingError(error.message)
}

/**
 * Publish drafts: members can see them from here on and they are locked.
 * Compare-and-set on `stage = 'draft'`; returns the ids that were published
 * (RLS and the publish guard refuse silently or with a message).
 */
export async function publishRequirementsDal(
  supabase: DbClient,
  requirementIds: string[],
  lateReason: string | null
): Promise<string[]> {
  if (requirementIds.length === 0) return []
  const { data, error } = await untyped(supabase)
    .from('requirements')
    .update({ stage: 'published', late_reason: lateReason, updated_at: new Date().toISOString() })
    .in('id', requirementIds)
    .eq('stage', 'draft')
    .eq('is_active', true)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  return ((data ?? []) as { id: string }[]).map((row) => row.id)
}

export async function archiveRequirementDal(supabase: DbClient, id: string): Promise<void> {
  const { error } = await supabase
    .from('requirements')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new UserFacingError(error.message)
}

export async function insertAssignmentsDal(
  supabase: DbClient,
  requirementId: string,
  personIds: string[]
): Promise<void> {
  if (personIds.length === 0) return

  const rows = personIds.map((pid) => ({
    requirement_id: requirementId,
    person_id: pid,
  }))

  const { error } = await supabase.from('requirement_assignments').upsert(rows, {
    onConflict: 'requirement_id,person_id',
    ignoreDuplicates: true,
  })
  if (error) throw new UserFacingError(error.message)
}

export async function updateAssignmentStatusDal(
  supabase: DbClient,
  assignmentId: string,
  status: string,
  progress?: number
): Promise<void> {
  const updates: Record<string, unknown> = { status }
  if (status === 'complete' || status === 'waived') {
    updates.completed_at = new Date().toISOString()
  }
  if (progress !== undefined) {
    updates.progress = progress
  }
  const { data, error } = await supabase
    .from('requirement_assignments')
    .update(updates)
    .eq('id', assignmentId)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  // RLS matches 0 rows silently — never report success on a no-op
  if (!data?.length) throw new UserFacingError('Could not update this requirement')
}

/** Where an assignment sits: its requirement, that requirement's group, and whose it is. */
export type AssignmentContext = {
  assignmentId: string
  requirementId: string
  groupId: string
  personId: string
}

export async function getAssignmentContextsDal(
  supabase: DbClient,
  assignmentIds: string[]
): Promise<AssignmentContext[]> {
  if (assignmentIds.length === 0) return []
  const { data } = await supabase
    .from('requirement_assignments')
    .select('id, requirement_id, person_id, requirements!inner(group_id)')
    .in('id', assignmentIds)
  return (data ?? []).map((row) => ({
    assignmentId: row.id,
    requirementId: row.requirement_id,
    personId: row.person_id,
    groupId: (row.requirements as unknown as { group_id: string }).group_id,
  }))
}

/** The assignment a progress entry belongs to, or null if it cannot be seen. */
export async function getProgressEntryAssignmentIdDal(
  supabase: DbClient,
  entryId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('requirement_progress_entries')
    .select('assignment_id')
    .eq('id', entryId)
    .maybeSingle()
  return data?.assignment_id ?? null
}

const CLOSED_STATUSES = '(complete,waived)'

/** "Already handled by Ben" — for when two officers act on the same item. */
async function alreadyHandledMessage(supabase: DbClient, assignmentIds: string[]): Promise<string> {
  const { data } = await supabase
    .from('requirement_assignments')
    .select('status, verifier:persons!requirement_assignments_verified_by_fkey(full_name)')
    .in('id', assignmentIds)
    .in('status', ['complete', 'waived'])
    .limit(1)
  const row = data?.[0]
  if (!row) return 'Could not update this requirement'
  const name = (row.verifier as { full_name: string } | null)?.full_name
  return name
    ? `Already handled by ${name}. Refresh to see the latest.`
    : 'Someone already handled this. Refresh to see the latest.'
}

/**
 * The officer's part on one assignment: confirm, mark complete, excuse.
 * Closing an assignment is compare-and-set — if another officer got there
 * first, nothing changes and the caller is told who did.
 */
export async function updateAssignmentOfficerDal(
  supabase: DbClient,
  assignmentId: string,
  updates: { status?: string; note?: string | null; verified_by?: string | null; progress?: number }
): Promise<void> {
  const row: Record<string, unknown> = {}
  const closing = updates.status === 'complete' || updates.status === 'waived'
  if (updates.status) {
    row.status = updates.status
    if (closing) row.completed_at = new Date().toISOString()
  }
  if (updates.note !== undefined) row.note = updates.note
  if (updates.verified_by !== undefined) row.verified_by = updates.verified_by
  if (updates.progress !== undefined) row.progress = updates.progress

  let query = supabase.from('requirement_assignments').update(row).eq('id', assignmentId)
  if (closing) query = query.not('status', 'in', CLOSED_STATUSES)
  const { data, error } = await query.select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) {
    throw new UserFacingError(
      closing
        ? await alreadyHandledMessage(supabase, [assignmentId])
        : 'Could not update this requirement'
    )
  }
}

export async function bulkMarkAttendanceDal(
  supabase: DbClient,
  assignmentIds: string[],
  markedBy: string
): Promise<void> {
  const ids = [...new Set(assignmentIds)]
  if (ids.length === 0) return
  const { data, error } = await supabase
    .from('requirement_assignments')
    .update({ status: 'complete', completed_at: new Date().toISOString(), verified_by: markedBy })
    .in('id', ids)
    .not('status', 'in', CLOSED_STATUSES)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if ((data?.length ?? 0) !== ids.length) {
    throw new UserFacingError(
      (data?.length ?? 0) > 0
        ? 'Some were already marked by someone else. Refresh to see the latest.'
        : await alreadyHandledMessage(supabase, ids)
    )
  }
}

/** Context needed to notify officers when an assignment is submitted. */
export async function getAssignmentSubmissionContextDal(
  supabase: DbClient,
  assignmentId: string
): Promise<{
  requirementId: string
  requirementTitle: string
  groupId: string
  personId: string
  submitterName: string
} | null> {
  const { data } = await supabase
    .from('requirement_assignments')
    .select(
      'requirement_id, person_id, requirements!inner(title, group_id), persons!requirement_assignments_person_id_fkey(full_name)'
    )
    .eq('id', assignmentId)
    .maybeSingle()

  if (!data) return null
  const req = data.requirements as unknown as { title: string; group_id: string }
  const person = data.persons as unknown as { full_name: string } | null
  return {
    requirementId: data.requirement_id,
    requirementTitle: req.title,
    groupId: req.group_id,
    personId: data.person_id,
    submitterName: person?.full_name ?? 'A member',
  }
}

/** starts_on per term id — used to shift dates when cloning across terms. */
export async function getTermStartDatesDal(
  supabase: DbClient,
  termIds: string[]
): Promise<Record<string, string | null>> {
  if (termIds.length === 0) return {}
  const { data } = await supabase.from('terms').select('id, starts_on').in('id', termIds)
  return Object.fromEntries((data ?? []).map((t) => [t.id, t.starts_on]))
}

/** Who logged a progress entry + the requirement title, for notifications. */
export async function getProgressEntryMetaDal(
  supabase: DbClient,
  entryId: string
): Promise<{ loggedBy: string; requirementTitle: string } | null> {
  const { data } = await supabase
    .from('requirement_progress_entries')
    .select('logged_by, requirement_assignments!inner(requirements!inner(title))')
    .eq('id', entryId)
    .maybeSingle()

  if (!data) return null
  const ra = data.requirement_assignments as unknown as { requirements: { title: string } }
  return { loggedBy: data.logged_by, requirementTitle: ra.requirements.title }
}

/** Hours after publishing in which an admin can still correct a requirement. */
export async function getFixWindowHoursDal(supabase: DbClient, groupId: string): Promise<number> {
  const { data } = await supabase.from('groups').select('settings').eq('id', groupId).maybeSingle()
  return groupOwnFixWindowHours(data?.settings)
}

export async function getAudienceContext(supabase: DbClient, groupId: string, termId: string) {
  const [groupRes, membersRes, holdersRes, subMembersRes] = await Promise.all([
    supabase.from('groups').select('settings').eq('id', groupId).maybeSingle(),
    supabase
      .from('group_memberships')
      .select('person_id, role_type_id, status_id, status_definitions!inner(slug)')
      .eq('group_id', groupId)
      .is('ended_at', null),
    supabase
      .from('position_assignments')
      .select('person_id, position_id')
      .eq('group_id', groupId)
      .eq('term_id', termId),
    supabase
      .from('subgroup_members')
      .select('person_id, subgroup_id, subgroups!inner(group_id)')
      .is('left_at', null)
      .eq('subgroups.group_id', groupId),
  ])

  return {
    candidatesCountAsActive: groupOwnCandidatesCountAsActive(groupRes.data?.settings),
    members: (membersRes.data ?? []).map((m) => ({
      person_id: m.person_id,
      role_type_id: m.role_type_id,
      status_id: m.status_id,
      status_slug: (m.status_definitions as { slug: string })?.slug ?? 'active',
    })),
    positionHolders: (holdersRes.data ?? []).map((h) => ({
      person_id: h.person_id,
      position_id: h.position_id,
    })),
    subgroupMembers: (subMembersRes.data ?? []).map((s) => ({
      person_id: s.person_id,
      subgroup_id: s.subgroup_id,
    })),
  }
}

export type CloneableRequirement = {
  id: string
  title: string
  description: string | null
  kind: string
  due_at: string | null
  occurs_at: string | null
  amount_cents: number | null
  quota_target: number | null
  quota_unit: string | null
  requires_verification: boolean
  entry_confirmation: EntryConfirmation
  count_each_person_once: boolean
  rate_category_id: string | null
  assign_to: string
  audience_role_type_ids: string[] | null
  audience_status_ids: string[] | null
  audience_position_ids: string[] | null
  audience_subgroup_ids: string[] | null
}

export async function getRequirementsForClone(
  supabase: DbClient,
  groupId: string,
  termId: string
): Promise<CloneableRequirement[]> {
  const { data } = await untyped(supabase)
    .from('requirements')
    .select(
      'id, title, description, kind, due_at, occurs_at, amount_cents, quota_target, quota_unit, requires_verification, entry_confirmation, count_each_person_once, rate_category_id, assign_to, audience_role_type_ids, audience_status_ids, audience_position_ids, audience_subgroup_ids'
    )
    .eq('group_id', groupId)
    .eq('term_id', termId)
    .eq('is_active', true)

  return (data ?? []) as CloneableRequirement[]
}

// --- Progress entries ---

export type ProgressEntryRow = {
  id: string
  assignment_id: string
  amount: number
  occurred_on: string
  note: string | null
  logged_by: string
  logged_by_name: string
  approved_by: string | null
  /** Who confirmed it, when someone has. */
  approved_by_name: string | null
  /** The other member named on the entry, if any (Phase 20.7). */
  with_person_id: string | null
  with_person_name: string | null
  created_at: string
}

const ENTRY_PEOPLE =
  'logger:persons!requirement_progress_entries_logged_by_fkey(full_name), approver:persons!requirement_progress_entries_approved_by_fkey(full_name), named:persons!requirement_progress_entries_with_person_id_fkey(full_name)'

type EntryRecord = {
  id: string
  assignment_id: string
  amount: number
  occurred_on: string
  note: string | null
  logged_by: string
  approved_by: string | null
  with_person_id: string | null
  created_at: string
  logger: { full_name: string } | null
  approver: { full_name: string } | null
  named: { full_name: string } | null
}

function toEntryRow(row: EntryRecord): ProgressEntryRow {
  return {
    id: row.id,
    assignment_id: row.assignment_id,
    amount: row.amount,
    occurred_on: row.occurred_on,
    note: row.note,
    logged_by: row.logged_by,
    logged_by_name: row.logger?.full_name ?? 'Unknown',
    approved_by: row.approved_by,
    approved_by_name: row.approver?.full_name ?? null,
    with_person_id: row.with_person_id ?? null,
    with_person_name: row.named?.full_name ?? null,
    created_at: row.created_at,
  }
}

export async function getProgressEntries(
  supabase: DbClient,
  assignmentId: string
): Promise<ProgressEntryRow[]> {
  const { data } = await untyped(supabase)
    .from('requirement_progress_entries')
    .select(`*, ${ENTRY_PEOPLE}`)
    .eq('assignment_id', assignmentId)
    .order('created_at', { ascending: false })

  return ((data ?? []) as EntryRecord[]).map(toEntryRow)
}

export type PendingEntryRow = ProgressEntryRow & {
  /** Whose assignment the entry counts toward. */
  person_id: string
  person_name: string
  assignment_progress: number
}

export async function getPendingEntriesForRequirement(
  supabase: DbClient,
  requirementId: string
): Promise<PendingEntryRow[]> {
  const { data } = await untyped(supabase)
    .from('requirement_progress_entries')
    .select(
      `*, ${ENTRY_PEOPLE}, requirement_assignments!inner(person_id, progress, requirement_id, persons!requirement_assignments_person_id_fkey(full_name))`
    )
    .is('approved_by', null)
    .eq('requirement_assignments.requirement_id', requirementId)
    .order('created_at', { ascending: true })

  type Row = EntryRecord & {
    requirement_assignments: {
      person_id: string
      progress: number | null
      persons: { full_name: string } | null
    }
  }
  return ((data ?? []) as Row[]).map((row) => ({
    ...toEntryRow(row),
    person_id: row.requirement_assignments.person_id,
    person_name: row.requirement_assignments.persons?.full_name ?? 'Unknown',
    assignment_progress: row.requirement_assignments.progress ?? 0,
  }))
}

/**
 * Log an entry. The database keeps the assignment's progress in step
 * (migration 20261221000013) and decides whether the entry counts yet.
 */
export async function createProgressEntryDal(
  supabase: DbClient,
  input: {
    assignmentId: string
    amount: number
    occurredOn: string
    note: string | null
    loggedBy: string
    approvedBy: string | null
    /** The other member, where the requirement asks for one. */
    withPersonId?: string | null
  }
): Promise<string> {
  const { data, error } = await untyped(supabase)
    .from('requirement_progress_entries')
    .insert({
      assignment_id: input.assignmentId,
      amount: input.amount,
      occurred_on: input.occurredOn,
      note: input.note,
      logged_by: input.loggedBy,
      approved_by: input.approvedBy,
      with_person_id: input.withPersonId ?? null,
    })
    .select('id')
    .single()
  if (error || !data) throw new UserFacingError(error?.message ?? 'The entry was not saved')
  return (data as { id: string }).id
}

export async function approveProgressEntryDal(
  supabase: DbClient,
  entryId: string,
  approvedBy: string
): Promise<void> {
  // Only an entry nobody has approved yet: two officers must not both
  // "approve" it (and both notify the member).
  const { data, error } = await supabase
    .from('requirement_progress_entries')
    .update({ approved_by: approvedBy })
    .eq('id', entryId)
    .is('approved_by', null)
    .select('assignment_id')

  if (error) throw new UserFacingError(error.message)
  if (!data?.[0]) {
    throw new UserFacingError('Someone already handled this entry. Refresh to see the latest.')
  }
}

export async function rejectProgressEntryDal(supabase: DbClient, entryId: string): Promise<void> {
  const { data: removed, error } = await supabase
    .from('requirement_progress_entries')
    .delete()
    .eq('id', entryId)
    .is('approved_by', null)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!removed?.length) {
    throw new UserFacingError('Someone already handled this entry. Refresh to see the latest.')
  }
}

// --- Entries that name another member (Phase 20.7) ---

export type EntryToConfirm = {
  id: string
  amount: number
  occurred_on: string
  note: string | null
  created_at: string
  requirement_id: string
  requirement_title: string
  quota_unit: string | null
  /** The member who logged it and whom it counts for. */
  person_name: string
}

/** Entries in this group that wait for the viewer to confirm. */
export async function getEntriesAwaitingMeDal(
  supabase: DbClient,
  groupId: string
): Promise<EntryToConfirm[]> {
  const { data } = await untyped(supabase).rpc('get_entries_awaiting_my_confirmation', {
    p_group_id: groupId,
  })
  return (data ?? []) as EntryToConfirm[]
}

export type EntryPartner = { id: string; name: string }

/** The members the viewer can name on an entry for their own assignment. */
export async function getEntryPartnerOptionsDal(
  supabase: DbClient,
  assignmentId: string
): Promise<EntryPartner[]> {
  const { data } = await untyped(supabase).rpc('get_entry_partner_options', {
    p_assignment_id: assignmentId,
  })
  return (data ?? []) as EntryPartner[]
}

export type EntryAnswer = {
  group_id: string
  requirement_id: string
  requirement_title: string
  logged_by: string
  answered_by_name: string | null
}

/** The member named confirms the entry, or says it did not happen. */
export async function answerProgressEntryDal(
  supabase: DbClient,
  entryId: string,
  confirm: boolean
): Promise<EntryAnswer> {
  const { data, error } = await untyped(supabase).rpc('confirm_progress_entry', {
    p_entry_id: entryId,
    p_confirm: confirm,
  })
  if (error || !data) throw new UserFacingError(error?.message ?? 'That did not save')
  return data as EntryAnswer
}

// --- Attendance-rate requirements (Phase 20.8b) ---

/**
 * Time passing changes a rate with no write (an event ends, a term closes):
 * ask the database to recount before showing the requirements pages.
 */
export async function refreshAttendanceRatesDal(
  supabase: DbClient,
  groupId: string
): Promise<void> {
  await untyped(supabase).rpc('refresh_attendance_rates', { p_group_id: groupId })
}

/** One member's count and the events behind it; null when not allowed. */
export async function getAttendanceRateDetailDal(
  supabase: DbClient,
  assignmentId: string
): Promise<RateDetail | null> {
  const { data } = await untyped(supabase).rpc('get_attendance_rate_detail', {
    p_assignment_id: assignmentId,
  })
  return (data as RateDetail | null) ?? null
}

/** Every member's count on one requirement, by assignment id. */
export async function getAttendanceRateSummaryDal(
  supabase: DbClient,
  requirementId: string
): Promise<Record<string, RateSummaryRow>> {
  const { data } = await untyped(supabase).rpc('get_attendance_rate_summary', {
    p_requirement_id: requirementId,
  })
  return Object.fromEntries(((data ?? []) as RateSummaryRow[]).map((r) => [r.assignment_id, r]))
}

// --- Readiness (Phase 20.9) ---

const READINESS_REQUIREMENT_COLUMNS =
  'id, title, kind, due_at, amount_cents, quota_target, quota_unit'

/**
 * A program's published requirements and everyone's standing on them. RLS
 * decides what comes back: admins see all of it, the people who run the
 * program see the requirements they run.
 */
export async function getProgramReadinessDal(
  supabase: DbClient,
  programId: string
): Promise<{ requirements: ReadinessRequirement[]; assignments: ReadinessAssignment[] }> {
  const { data: reqs } = await untyped(supabase)
    .from('requirements')
    .select(READINESS_REQUIREMENT_COLUMNS)
    .eq('program_id', programId)
    .eq('stage', 'published')
    .eq('is_active', true)
    .order('due_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
  const requirements = (reqs ?? []) as ReadinessRequirement[]
  if (requirements.length === 0) return { requirements, assignments: [] }

  const { data } = await untyped(supabase)
    .from('requirement_assignments')
    .select(
      'id, requirement_id, person_id, status, progress, note, voided_at, persons!requirement_assignments_person_id_fkey(full_name), verifier:persons!requirement_assignments_verified_by_fkey(full_name)'
    )
    .in(
      'requirement_id',
      requirements.map((r) => r.id)
    )
  type Raw = Omit<ReadinessAssignment, 'person_name' | 'verified_by_name'> & {
    persons: { full_name: string } | null
    verifier: { full_name: string } | null
  }
  const assignments = ((data ?? []) as unknown as Raw[]).map(({ persons, verifier, ...a }) => ({
    ...a,
    status: a.status ?? 'pending',
    progress: a.progress ?? 0,
    person_name: persons?.full_name ?? 'Unknown',
    verified_by_name: verifier?.full_name ?? null,
  }))
  return { requirements, assignments }
}

/**
 * What one person has not finished in a group this term: published, active
 * requirements, void and excused items left out. For the warning before a
 * role or status change.
 */
export async function getUnfinishedItemsDal(
  supabase: DbClient,
  groupId: string,
  termId: string,
  personId: string
): Promise<UnfinishedItem[]> {
  const client = untyped(supabase)
  const { data: reqs } = await client
    .from('requirements')
    .select(`${READINESS_REQUIREMENT_COLUMNS}, program_id`)
    .eq('group_id', groupId)
    .eq('term_id', termId)
    .eq('stage', 'published')
    .eq('is_active', true)
  const requirements = (reqs ?? []) as (ReadinessRequirement & { program_id: string | null })[]
  if (requirements.length === 0) return []

  const programIds = [...new Set(requirements.flatMap((r) => (r.program_id ? [r.program_id] : [])))]
  const [{ data: rows }, { data: programs }] = await Promise.all([
    client
      .from('requirement_assignments')
      .select('id, requirement_id, person_id, status, progress, note')
      .eq('person_id', personId)
      .is('voided_at', null)
      .in('status', ['pending', 'in_progress', 'submitted'])
      .in(
        'requirement_id',
        requirements.map((r) => r.id)
      ),
    programIds.length > 0
      ? client.from('requirement_programs').select('id, name').in('id', programIds)
      : Promise.resolve({ data: [] }),
  ])
  const byId = new Map(requirements.map((r) => [r.id, r]))
  const programName = new Map(
    ((programs ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name])
  )
  type Raw = {
    id: string
    requirement_id: string
    person_id: string
    status: string
    progress: number | null
    note: string | null
  }
  return ((rows ?? []) as Raw[])
    .flatMap((a) => {
      const r = byId.get(a.requirement_id)
      if (!r) return []
      return [
        {
          requirement_id: r.id,
          title: r.title,
          program_name: r.program_id ? (programName.get(r.program_id) ?? null) : null,
          detail: missingDetail(r, {
            ...a,
            progress: a.progress ?? 0,
            person_name: '',
            verified_by_name: null,
            voided_at: null,
          }),
        },
      ]
    })
    .sort(
      (a, b) =>
        (a.program_name ?? '~').localeCompare(b.program_name ?? '~') ||
        a.title.localeCompare(b.title)
    )
}

export async function getTermNameDal(supabase: DbClient, termId: string): Promise<string | null> {
  const { data } = await supabase.from('terms').select('name').eq('id', termId).maybeSingle()
  return data?.name ?? null
}
