'use server'

import { createValidatedAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertCanActOnAssignments } from '@/actions/utils/assert-requirement-access'
import { getFullAccessPersonIdsDal } from '@/dal/members'
import { notifyExcuseAnswered, notifyExcuseRequested } from '@/dal/notification-triggers'
import {
  createExcuseRequestDal,
  declineExcuseRequestDal,
  getExcuseRequestTargetDal,
  getRequirementChairPersonIdsDal,
  grantExcuseRequestDal,
  withdrawExcuseRequestDal,
} from '@/dal/requirement-excuses'
import { getAssignmentSubmissionContextDal, updateAssignmentOfficerDal } from '@/dal/requirements'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  declineExcuseRequestSchema,
  excuseAssignmentSchema,
  excuseRequestIdSchema,
  requestExcuseSchema,
} from '@/lib/validations/requirement'

/**
 * Phase 20.2 "Excuses". An admin or the chair excuses someone with a
 * recorded reason; a member can ask, and the admin or chair answers.
 * RLS and the guard triggers enforce the same rules (migration
 * 20261221000002); the asserts here give a clear denial (finding #5).
 */

/** Tell the member, unless they are the one who acted. Same group, so the actor's client can deliver. */
async function tellMember(
  supabase: DbClient,
  actorPersonId: string,
  assignmentId: string,
  outcome: 'excused' | 'declined'
): Promise<void> {
  const ctx = await getAssignmentSubmissionContextDal(supabase, assignmentId)
  if (!ctx || ctx.personId === actorPersonId) return
  await notifyExcuseAnswered(
    supabase,
    ctx.groupId,
    ctx.personId,
    ctx.requirementTitle,
    outcome,
    `/requirements/${ctx.requirementId}`
  )
}

/** An admin or the chair excuses someone directly. */
export const excuseAssignment = createValidatedOrgAction(
  excuseAssignmentSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    await assertCanActOnAssignments(supabase, groupId, actor.personId, [input.assignmentId], {
      excuse: true,
    })
    await updateAssignmentOfficerDal(supabase, input.assignmentId, {
      status: 'waived',
      note: input.reason,
      verified_by: actor.personId,
    })
    await tellMember(supabase, actor.personId, input.assignmentId, 'excused')
  }
)

/** A member asks to be excused from their own requirement. */
export const requestExcuse = createValidatedAction(
  requestExcuseSchema,
  async (supabase, actor, input): Promise<void> => {
    const ctx = await getAssignmentSubmissionContextDal(supabase, input.assignmentId)
    if (!ctx || ctx.personId !== actor.personId) {
      throw new UserFacingError('You can only ask to be excused from your own requirement')
    }
    await createExcuseRequestDal(supabase, input.assignmentId, actor.personId, input.reason)

    const [adminIds, chairIds] = await Promise.all([
      getFullAccessPersonIdsDal(supabase, ctx.groupId),
      getRequirementChairPersonIdsDal(supabase, ctx.requirementId),
    ])
    const officerIds = [...new Set([...adminIds, ...chairIds])].filter(
      (pid) => pid !== actor.personId
    )
    await notifyExcuseRequested(
      supabase,
      ctx.groupId,
      ctx.submitterName,
      ctx.requirementTitle,
      `/requirements/${ctx.requirementId}`,
      officerIds
    )
  }
)

/** The member takes their own waiting request back. */
export const withdrawExcuseRequest = createValidatedAction(
  excuseRequestIdSchema,
  async (supabase, actor, input): Promise<void> => {
    await withdrawExcuseRequestDal(supabase, input.requestId, actor.personId)
  }
)

/** The request's assignment, after checking the caller may excuse on it. */
async function assertCanAnswer(
  supabase: DbClient,
  groupId: string,
  actorPersonId: string,
  requestId: string
): Promise<string> {
  const target = await getExcuseRequestTargetDal(supabase, requestId)
  if (!target) throw new UserFacingError('That request is no longer there. Refresh to see.')
  await assertCanActOnAssignments(supabase, groupId, actorPersonId, [target.assignmentId], {
    excuse: true,
  })
  return target.assignmentId
}

export const grantExcuseRequest = createValidatedOrgAction(
  excuseRequestIdSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    const assignmentId = await assertCanAnswer(supabase, groupId, actor.personId, input.requestId)
    await grantExcuseRequestDal(supabase, input.requestId)
    await tellMember(supabase, actor.personId, assignmentId, 'excused')
  }
)

export const declineExcuseRequest = createValidatedOrgAction(
  declineExcuseRequestSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    const assignmentId = await assertCanAnswer(supabase, groupId, actor.personId, input.requestId)
    await declineExcuseRequestDal(supabase, input.requestId, input.note || null)
    await tellMember(supabase, actor.personId, assignmentId, 'declined')
  }
)
