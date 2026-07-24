'use server'

import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createOrgQueryAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import type { IssueWithDetails } from '@/dal/issues'
import {
  assignIssueDal,
  createIssueDal,
  deleteIssueDal,
  escalateIssueDal,
  getIssueByIdDal,
  getIssueOwnerDal,
  getIssuesForGroupDal,
  getOverseeingGroupDal,
  getRoomsForFacilityDal,
  resolveIssuePhotoUrlsDal,
  updateIssueStatusDal,
} from '@/dal/issues'
import { getFullAccessPersonIdsDal } from '@/dal/members'
import { getHouseManagerPersonIdsDal } from '@/dal/positions'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  notifyIssueAssigned,
  notifyIssueEscalated,
  notifyIssueReported,
  notifyIssueStatusChanged,
} from '@/lib/notifications/triggers'
import type { Database } from '@/lib/supabase/types'
import {
  assignIssueSchema,
  deleteIssueSchema,
  escalateIssueSchema,
  reportIssueSchema,
  updateIssueStatusSchema,
} from '@/lib/validations/issue'

/**
 * Cross-group notification inserts (escalated group's managers, the reporter
 * when the OTHER group resolves) are RLS-impossible with the actor's client —
 * you can only insert notifications into your own groups, and you can't read
 * another group's membership to find its managers. Same pattern as
 * budgets.action.ts: the app-level gate runs first, then the service role
 * delivers. RLS cannot protect a service-role write; the gate is the boundary.
 */
function serviceRoleClient(): DbClient {
  return createAdminClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

/**
 * Triage rights = full-access admin OR house-manager module admin of the
 * given group (matches the issues_update RLS policy). App-side so denials
 * are friendly instead of silent 0-row no-ops.
 */
async function assertIssueManager(supabase: DbClient, groupId: string): Promise<void> {
  const [{ data: adminIds }, { data: moduleIds }] = await Promise.all([
    supabase.rpc('get_my_admin_group_ids'),
    supabase.rpc('get_my_module_admin_group_ids', { p_module: 'house_manager' }),
  ])
  const allowed = new Set([
    ...((adminIds as string[] | null) ?? []),
    ...((moduleIds as string[] | null) ?? []),
  ])
  if (!allowed.has(groupId)) {
    throw new UserFacingError('Only group admins or the house manager can do this')
  }
}

/** The cookie group must actually be a party to the issue (reporting or
 * escalated side) — a manager of two groups must not act from the wrong one. */
function assertGroupIsParty(
  owner: { group_id: string; escalated_to_group_id: string | null },
  groupId: string
): void {
  if (owner.group_id !== groupId && owner.escalated_to_group_id !== groupId) {
    throw new UserFacingError('This issue belongs to a different group')
  }
}

/** Managers of a group = full-access admins + house-manager holders. */
async function findManagerIds(supabase: DbClient, groupId: string): Promise<string[]> {
  const [adminIds, houseManagerIds] = await Promise.all([
    getFullAccessPersonIdsDal(supabase, groupId),
    getHouseManagerPersonIdsDal(supabase, groupId),
  ])
  return [...new Set([...adminIds, ...houseManagerIds])]
}

// ── Queries ────────────────────────────────────────────────────────────────

export const getIssues = createOrgQueryAction<
  { kind?: string; status?: string; priority?: string },
  IssueWithDetails[]
>(async (supabase, _actor, groupId, input) => {
  return getIssuesForGroupDal(supabase, groupId, input)
})

export const getIssueDetail = createOrgQueryAction<{ id: string }, IssueWithDetails>(
  async (supabase, _actor, _groupId, input) => {
    const row = await getIssueByIdDal(supabase, input.id)
    if (!row) throw new UserFacingError('Issue not found')
    return row
  }
)

/** Signed URLs for an issue's photos (storage RLS scopes who can sign). */
export const getIssuePhotoUrls = createOrgQueryAction<{ paths: string[] }, Record<string, string>>(
  async (supabase, _actor, _groupId, input) => {
    return resolveIssuePhotoUrlsDal(supabase, input.paths.slice(0, 10))
  }
)

/** Rooms of a facility, for the report form's room picker. */
export const getFacilityRooms = createOrgQueryAction<
  { facilityId: string },
  Array<{ id: string; name: string }>
>(async (supabase, _actor, _groupId, input) => {
  return getRoomsForFacilityDal(supabase, input.facilityId)
})

// ── Report (any member) ────────────────────────────────────────────────────

export const reportIssue = createValidatedOrgAction(
  reportIssueSchema,
  async (supabase, actor, groupId, input) => {
    // Photos must live in the reporter's own storage folder
    if (input.photo_paths?.some((p) => !p.startsWith(`${actor.personId}/`))) {
      throw new UserFacingError('Photo paths must be your own uploads')
    }

    const id = await createIssueDal(supabase, groupId, actor.personId, input)

    try {
      const managerIds = await findManagerIds(supabase, groupId)
      if (managerIds.length > 0) {
        await notifyIssueReported(
          supabase,
          groupId,
          input.title,
          input.priority ?? 'medium',
          '/issues',
          managerIds
        )
      }
    } catch {
      // Notifications are best-effort
    }

    return id
  },
  { revalidatePaths: ['/issues'] }
)

// ── Update status ──────────────────────────────────────────────────────────

export const updateIssueStatus = createValidatedOrgAction(
  updateIssueStatusSchema,
  async (supabase, _actor, groupId, input) => {
    const owner = await getIssueOwnerDal(supabase, input.id)
    if (!owner) throw new UserFacingError('Issue not found')
    assertGroupIsParty(owner, groupId)
    await assertIssueManager(supabase, groupId)

    const result = await updateIssueStatusDal(
      supabase,
      input.id,
      input.status,
      input.resolution_note
    )
    if (!result.success) throw new UserFacingError(result.error ?? 'Update failed')

    try {
      const issue = await getIssueByIdDal(supabase, input.id)
      if (issue) {
        // The reporter lives in the issue's REPORTING group — when the
        // escalated group resolves, the actor can't insert there, so the
        // service role delivers with the reporter's own group context
        await notifyIssueStatusChanged(
          serviceRoleClient(),
          owner.group_id,
          issue.title,
          input.status,
          '/issues',
          owner.reported_by
        )
      }
    } catch {
      // Notifications are best-effort
    }
  },
  { revalidatePaths: ['/issues'] }
)

// ── Assign ─────────────────────────────────────────────────────────────────

export const assignIssue = createValidatedOrgAction(
  assignIssueSchema,
  async (supabase, _actor, groupId, input) => {
    const owner = await getIssueOwnerDal(supabase, input.id)
    if (!owner) throw new UserFacingError('Issue not found')
    assertGroupIsParty(owner, groupId)
    await assertIssueManager(supabase, groupId)

    const result = await assignIssueDal(supabase, input.id, input.assigned_to)
    if (!result.success) throw new UserFacingError(result.error ?? 'Assign failed')

    try {
      if (input.assigned_to) {
        const issue = await getIssueByIdDal(supabase, input.id)
        if (issue) {
          // Deliver into a group the assignee actually belongs to
          const admin = serviceRoleClient()
          const { data: membership } = await admin
            .from('group_memberships')
            .select('group_id')
            .eq('person_id', input.assigned_to)
            .in(
              'group_id',
              [owner.group_id, owner.escalated_to_group_id].filter(Boolean) as string[]
            )
            .is('ended_at', null)
            .limit(1)
            .maybeSingle()
          await notifyIssueAssigned(
            admin,
            membership?.group_id ?? owner.group_id,
            issue.title,
            '/issues',
            input.assigned_to
          )
        }
      }
    } catch {
      // Notifications are best-effort
    }
  },
  { revalidatePaths: ['/issues'] }
)

// ── Escalate ───────────────────────────────────────────────────────────────

export const escalateIssue = createValidatedOrgAction(
  escalateIssueSchema,
  async (supabase, actor, groupId, input) => {
    const owner = await getIssueOwnerDal(supabase, input.id)
    if (!owner) throw new UserFacingError('Issue not found')
    // Escalation is the REPORTING group's move
    if (owner.group_id !== groupId)
      throw new UserFacingError('Only the reporting group can escalate this issue')
    await assertIssueManager(supabase, groupId)
    if (owner.escalated_to_group_id) throw new UserFacingError('Issue is already escalated')

    const oversight = await getOverseeingGroupDal(supabase, groupId)
    if (!oversight) throw new UserFacingError('No overseeing group found for escalation')

    const result = await escalateIssueDal(supabase, input.id, oversight.id, actor.personId)
    if (!result.success) throw new UserFacingError(result.error ?? 'Escalate failed')

    try {
      const issue = await getIssueByIdDal(supabase, input.id)
      if (issue) {
        const { data: fromGroup } = await supabase
          .from('groups')
          .select('name')
          .eq('id', groupId)
          .single()
        // The escalated group's managers are invisible to the actor's RLS —
        // the service role both finds them and delivers to their group
        const admin = serviceRoleClient()
        const escalatedManagerIds = await findManagerIds(admin, oversight.id)
        if (escalatedManagerIds.length > 0) {
          await notifyIssueEscalated(
            admin,
            oversight.id,
            issue.title,
            fromGroup?.name ?? 'another group',
            '/issues',
            escalatedManagerIds
          )
        }
      }
    } catch {
      // Notifications are best-effort
    }
  },
  { revalidatePaths: ['/issues'] }
)

// ── Delete ─────────────────────────────────────────────────────────────────

export const deleteIssue = createValidatedOrgAction(
  deleteIssueSchema,
  async (supabase, _actor, groupId, input) => {
    const owner = await getIssueOwnerDal(supabase, input.id)
    if (!owner) throw new UserFacingError('Issue not found')
    if (owner.group_id !== groupId)
      throw new UserFacingError('Only the reporting group can delete this issue')

    const result = await deleteIssueDal(supabase, input.id)
    if (!result.success) throw new UserFacingError(result.error ?? 'Delete failed')
  },
  { revalidatePaths: ['/issues'] }
)
