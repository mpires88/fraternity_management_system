import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { ExcuseRequestStatus, MyExcuseRequest } from '@/lib/utils/requirement-excuses'

/**
 * `requirement_excuse_requests` and `get_requirement_chair_person_ids` come
 * from migration 20261221000002 and are not in the generated types until
 * `npm run types:db` is re-run after the push.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** A request waiting for the chair or an admin, with who asked. */
export type PendingExcuseRequest = {
  id: string
  assignment_id: string
  person_id: string
  person_name: string
  reason: string
  created_at: string
}

/** The viewer's own requests on the given assignments, newest first. */
export async function getMyExcuseRequestsDal(
  supabase: DbClient,
  personId: string,
  assignmentIds: string[]
): Promise<MyExcuseRequest[]> {
  if (assignmentIds.length === 0) return []
  const { data } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .select(
      'id, assignment_id, status, reason, decision_note, created_at, decider:persons!requirement_excuse_requests_decided_by_fkey(full_name)'
    )
    .eq('requested_by', personId)
    .in('assignment_id', assignmentIds)
    .order('created_at', { ascending: false })

  type Raw = {
    id: string
    assignment_id: string
    status: ExcuseRequestStatus
    reason: string
    decision_note: string | null
    created_at: string
    decider: { full_name: string } | null
  }
  return ((data ?? []) as unknown as Raw[]).map((row) => ({
    id: row.id,
    assignment_id: row.assignment_id,
    status: row.status,
    reason: row.reason,
    decision_note: row.decision_note,
    decided_by_name: row.decider?.full_name ?? null,
    created_at: row.created_at,
  }))
}

/**
 * Requests waiting on one requirement. RLS returns them only to admins and
 * the chair, so everyone else gets an empty list.
 */
export async function getPendingExcuseRequestsDal(
  supabase: DbClient,
  requirementId: string
): Promise<PendingExcuseRequest[]> {
  const { data } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .select(
      'id, assignment_id, reason, created_at, requested_by, requester:persons!requirement_excuse_requests_requested_by_fkey(full_name), requirement_assignments!inner(requirement_id)'
    )
    .eq('status', 'pending')
    .eq('requirement_assignments.requirement_id', requirementId)
    .order('created_at', { ascending: true })

  type Raw = {
    id: string
    assignment_id: string
    reason: string
    created_at: string
    requested_by: string
    requester: { full_name: string } | null
  }
  return ((data ?? []) as unknown as Raw[]).map((row) => ({
    id: row.id,
    assignment_id: row.assignment_id,
    person_id: row.requested_by,
    person_name: row.requester?.full_name ?? 'Unknown',
    reason: row.reason,
    created_at: row.created_at,
  }))
}

/** The assignment and requester of one request, or null if it cannot be seen. */
export async function getExcuseRequestTargetDal(
  supabase: DbClient,
  requestId: string
): Promise<{ assignmentId: string; requestedBy: string } | null> {
  const { data } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .select('assignment_id, requested_by')
    .eq('id', requestId)
    .maybeSingle()
  const row = data as { assignment_id: string; requested_by: string } | null
  return row ? { assignmentId: row.assignment_id, requestedBy: row.requested_by } : null
}

export async function createExcuseRequestDal(
  supabase: DbClient,
  assignmentId: string,
  requestedBy: string,
  reason: string
): Promise<void> {
  const { error } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .insert({ assignment_id: assignmentId, requested_by: requestedBy, reason })
  if (!error) return
  // 23505 = the one-open-request-per-assignment index.
  if (error.code === '23505') {
    throw new UserFacingError('You already have a request waiting for this requirement')
  }
  throw new UserFacingError(
    error.code === '42501'
      ? 'You cannot ask to be excused from this requirement. It may already be finished.'
      : error.message
  )
}

/**
 * Answers or takes back a request, only while it is still waiting
 * (compare-and-set: a second person acting gets a clear message, not a
 * silent no-op).
 */
async function closeExcuseRequestDal(
  supabase: DbClient,
  requestId: string,
  fields: { status: Exclude<ExcuseRequestStatus, 'pending'>; decision_note?: string | null },
  goneMessage: string
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .update(fields)
    .eq('id', requestId)
    .eq('status', 'pending')
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError(goneMessage)
}

const ALREADY_ANSWERED = 'This request was already answered. Refresh to see the latest.'

/** Granting also excuses the assignment, in the database, in the same step. */
export async function grantExcuseRequestDal(supabase: DbClient, requestId: string): Promise<void> {
  await closeExcuseRequestDal(supabase, requestId, { status: 'granted' }, ALREADY_ANSWERED)
}

export async function declineExcuseRequestDal(
  supabase: DbClient,
  requestId: string,
  note: string | null
): Promise<void> {
  await closeExcuseRequestDal(
    supabase,
    requestId,
    { status: 'declined', decision_note: note },
    ALREADY_ANSWERED
  )
}

export async function withdrawExcuseRequestDal(
  supabase: DbClient,
  requestId: string,
  requestedBy: string
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('requirement_excuse_requests')
    .update({ status: 'withdrawn' })
    .eq('id', requestId)
    .eq('requested_by', requestedBy)
    .eq('status', 'pending')
    .select('id')
  if (error) throw new UserFacingError(error.message)
  if (!data?.length) throw new UserFacingError(ALREADY_ANSWERED)
}

/** The chair(s) of a requirement, for "someone asked to be excused" notices. */
export async function getRequirementChairPersonIdsDal(
  supabase: DbClient,
  requirementId: string
): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('get_requirement_chair_person_ids', {
    p_requirement_id: requirementId,
  })
  return (data as string[] | null) ?? []
}
