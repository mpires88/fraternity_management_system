import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { JoinRequest } from '@/lib/utils/join-requests'

/**
 * A group's open join link and the requests that come in through it
 * (Phase 24.2). Nothing here is in the generated types until
 * `npm run types:db` is re-run, hence the casts.
 */

type RpcError = { message: string; code?: string } | null
type Loose = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: RpcError }>
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string
      ) => {
        order: (
          column: string,
          options: { ascending: boolean }
        ) => { limit: (n: number) => Promise<{ data: unknown }> }
        maybeSingle: () => Promise<{ data: unknown }>
      }
    }
  }
}
const loose = (supabase: DbClient) => supabase as unknown as Loose

function friendly(error: RpcError, fallback: string): UserFacingError {
  // P0001 / 42501 carry a message written for the person.
  return new UserFacingError(
    error?.code === 'P0001' || error?.code === '42501' ? error.message : fallback
  )
}

export type JoinLink = { token: string; enabled: boolean }

/** The group's link, if it has ever been turned on. Admins only (RLS). */
export async function getJoinLinkDal(
  supabase: DbClient,
  groupId: string
): Promise<JoinLink | null> {
  const { data } = await loose(supabase)
    .from('group_join_links')
    .select('token, enabled')
    .eq('group_id', groupId)
    .maybeSingle()
  return (data as JoinLink | null) ?? null
}

export async function setJoinLinkDal(
  supabase: DbClient,
  groupId: string,
  action: 'on' | 'off' | 'new'
): Promise<JoinLink> {
  const { data, error } = await loose(supabase).rpc('set_join_link', {
    p_group_id: groupId,
    p_action: action,
  })
  if (error || !data) throw friendly(error, 'The link could not be changed. Please try again.')
  return data as JoinLink
}

/** Requests to join the group, newest first. Admins only (RLS). */
export async function listJoinRequestsDal(
  supabase: DbClient,
  groupId: string
): Promise<JoinRequest[]> {
  const { data } = await loose(supabase)
    .from('join_requests')
    .select(
      'id, email, full_name, name_in_school, grad_year, old_school_email, old_personal_email, phone, member_number, initiation_year, big_name, note, status, matched_person_id, decided_at, created_at'
    )
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(200)
  return (data as JoinRequest[] | null) ?? []
}

/** Links a request to a profile (returns the invite token) or declines it (null). */
export async function decideJoinRequestDal(
  supabase: DbClient,
  requestId: string,
  action: 'link' | 'decline',
  personId: string | null
): Promise<string | null> {
  const { data, error } = await loose(supabase).rpc('decide_join_request', {
    p_request_id: requestId,
    p_action: action,
    p_person_id: personId,
  })
  if (error) throw friendly(error, 'The request could not be saved. Please try again.')
  return (data as string | null) ?? null
}

export type JoinLinkInfo = {
  /** for the server only: never sent to the visitor */
  group_id: string
  group_name: string
  is_primary: boolean
  org_name: string
  legal_name: string | null
  parent_name: string | null
  primary_group_name: string | null
}

/** Which group a live link is for; null when it is off or unknown. Service role. */
export async function getJoinLinkInfoDal(
  admin: DbClient,
  token: string
): Promise<JoinLinkInfo | null> {
  const { data } = await loose(admin).rpc('get_join_link_info', { p_token: token })
  return (data as JoinLinkInfo | null) ?? null
}

/** again: that email already has a request waiting (nothing new was filed). */
export type JoinSubmitResult = 'ok' | 'again' | 'closed' | 'busy' | 'invalid'

/** Files a request from the public form. Service role. */
export async function submitJoinRequestDal(
  admin: DbClient,
  token: string,
  fields: Record<string, unknown>
): Promise<JoinSubmitResult> {
  const { data, error } = await loose(admin).rpc('submit_join_request', {
    p_token: token,
    p: fields,
  })
  if (error) return 'invalid'
  return data as JoinSubmitResult
}

/** One request's email, for the note sent when it is declined. Admins of its group only (RLS). */
export async function getJoinRequestEmailDal(
  supabase: DbClient,
  groupId: string,
  requestId: string
): Promise<string | null> {
  const rows = await listJoinRequestsDal(supabase, groupId)
  return rows.find((r) => r.id === requestId)?.email ?? null
}
