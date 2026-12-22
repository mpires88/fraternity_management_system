import { getMyRequirementAccessDal } from '@/dal/requirement-managers'
import {
  type AssignmentContext,
  getAssignmentContextsDal,
  getRequirementById,
} from '@/dal/requirements'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  canActOnAssignment,
  type RequirementAccess,
  resolveRequirementAccess,
} from '@/lib/utils/requirement-access'

/**
 * Phase 20.1 "Run by" gates for requirement actions. RLS and the guard
 * triggers enforce the same rules; asserting here gives a clear denial
 * instead of a silent no-op (CLAUDE.md recurring finding #5), and checks the
 * target belongs to the current group.
 */

async function isGroupAdmin(supabase: DbClient, groupId: string): Promise<boolean> {
  const { data } = await supabase.rpc('get_my_admin_group_ids')
  return ((data as string[] | null) ?? []).includes(groupId)
}

async function accessFor(
  supabase: DbClient,
  groupId: string,
  requirementId: string
): Promise<RequirementAccess> {
  const [admin, mine] = await Promise.all([
    isGroupAdmin(supabase, groupId),
    getMyRequirementAccessDal(supabase),
  ])
  return resolveRequirementAccess(requirementId, admin, mine)
}

/** Admins and the chair may edit a requirement of the current group. */
export async function assertCanEditRequirement(
  supabase: DbClient,
  groupId: string,
  requirementId: string
): Promise<RequirementAccess> {
  const requirement = await getRequirementById(supabase, requirementId)
  if (!requirement || requirement.group_id !== groupId) {
    throw new UserFacingError('That requirement is not part of this group')
  }
  const access = await accessFor(supabase, groupId, requirementId)
  if (!access.canEdit) {
    throw new UserFacingError('Only an admin or the chair can edit this requirement')
  }
  return access
}

/**
 * The officer's part on other people's assignments. Every assignment must
 * sit on one requirement of the current group. `excuse` narrows it to
 * admins and the chair.
 */
export async function assertCanActOnAssignments(
  supabase: DbClient,
  groupId: string,
  actorPersonId: string,
  assignmentIds: string[],
  options: { excuse?: boolean } = {}
): Promise<AssignmentContext[]> {
  const ids = [...new Set(assignmentIds)]
  const contexts = await getAssignmentContextsDal(supabase, ids)
  const denied = 'You do not run this requirement'
  // Rows the caller cannot see come back missing: same answer as "not allowed".
  if (ids.length === 0 || contexts.length !== ids.length) throw new UserFacingError(denied)

  const requirementId = contexts[0].requirementId
  if (contexts.some((c) => c.groupId !== groupId || c.requirementId !== requirementId)) {
    throw new UserFacingError('Those are not all part of one requirement in this group')
  }

  const access = await accessFor(supabase, groupId, requirementId)
  if (!access.canRun) throw new UserFacingError(denied)
  if (options.excuse && !access.canEdit) {
    throw new UserFacingError('Only an admin or the chair can excuse someone')
  }
  if (contexts.some((c) => !canActOnAssignment(access, actorPersonId, c.personId))) {
    throw new UserFacingError(
      'You cannot do the officer\u2019s part on your own requirement. Ask another officer.'
    )
  }
  return contexts
}
