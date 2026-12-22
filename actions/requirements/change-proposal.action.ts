'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  notifyChangeDecided,
  notifyChangeProposed,
  notifyRequirementChanged,
  notifyRequirementsPublished,
} from '@/dal/notification-triggers'
import {
  type ChangeProposalRow,
  decideRequirementChangeDal,
  getChangeAffectedPersonIdsDal,
  getChangeDeciderPersonIdsDal,
  getChangeProposalsDal,
  proposeRequirementChangeDal,
  voteRequirementChangeDal,
  withdrawRequirementChangeDal,
} from '@/dal/requirement-proposals'
import {
  getFixWindowHoursDal,
  getRequirementById,
  getRequirementsForGroup,
} from '@/dal/requirements'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { needsLateReason } from '@/lib/utils/requirement-stage'
import {
  changeProposalIdSchema,
  decideRequirementChangeSchema,
  proposeLateAdditionsSchema,
  proposeRequirementChangeSchema,
  voteRequirementChangeSchema,
} from '@/lib/validations/requirement'

/**
 * Phase 20.5b: change proposals. Making a published requirement harder, or
 * adding one to a term that is already published, needs approval: by the
 * presiding officer or by a vote of the executive board, as the group has
 * set. Who may propose, decide and vote, the vote count, the notice period
 * and the change itself are all enforced in the database (migration
 * 20261221000012); these actions check the proposal belongs to the current
 * group and send the notices. Everyone told is in this group, so the
 * actor's client can deliver.
 */

const PATH = '/requirements'

/** The proposal as the caller may see it, or a refusal if it is not in this group. */
async function proposalInGroup(
  supabase: DbClient,
  groupId: string,
  proposalId: string
): Promise<ChangeProposalRow> {
  const found = (await getChangeProposalsDal(supabase, groupId, null)).find(
    (p) => p.id === proposalId
  )
  if (!found) throw new UserFacingError('That proposal was not found in this group.')
  return found
}

/** Ask the people whose turn it is, except the one who just acted. */
async function askDeciders(
  supabase: DbClient,
  groupId: string,
  actorPersonId: string,
  proposalId: string,
  title: string,
  ask: 'decide' | 'vote' | 'tie'
): Promise<void> {
  const deciders = await getChangeDeciderPersonIdsDal(supabase, proposalId)
  await notifyChangeProposed(
    supabase,
    groupId,
    title,
    ask,
    PATH,
    deciders.filter((id) => id !== actorPersonId)
  )
}

/** After a decision: tell whoever proposed it and, if approved, the members it touches. */
async function tellOutcome(
  supabase: DbClient,
  groupId: string,
  actorPersonId: string,
  proposal: ChangeProposalRow,
  outcome: 'approved' | 'declined'
): Promise<void> {
  const title = proposal.requirement.title
  if (proposal.proposed_by !== actorPersonId) {
    await notifyChangeDecided(supabase, groupId, proposal.proposed_by, title, outcome, PATH)
  }
  if (outcome !== 'approved') return

  const affected = (await getChangeAffectedPersonIdsDal(supabase, proposal.id)).filter(
    (id) => id !== actorPersonId
  )
  if (proposal.kind === 'publish') {
    await notifyRequirementsPublished(
      supabase,
      groupId,
      PATH,
      new Map(affected.map((id) => [id, [title]])),
      proposal.reason
    )
  } else {
    await notifyRequirementChanged(supabase, groupId, title, proposal.reason, PATH, affected)
  }
}

/** Propose a harder change to one published requirement (an admin or its chair). */
export const proposeRequirementChange = createValidatedOrgAction(
  proposeRequirementChangeSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    const requirement = await getRequirementById(supabase, input.requirementId)
    if (!requirement || requirement.group_id !== groupId) {
      throw new UserFacingError('That requirement was not found in this group.')
    }

    const proposalId = await proposeRequirementChangeDal(
      supabase,
      requirement.id,
      input.changes ?? {},
      input.reason
    )
    const proposal = await proposalInGroup(supabase, groupId, proposalId)
    await askDeciders(
      supabase,
      groupId,
      actor.personId,
      proposalId,
      requirement.title,
      proposal.approver === 'exec_board' ? 'vote' : 'decide'
    )
  }
)

/**
 * Drafts in a term whose requirements are already published cannot simply
 * be published: each becomes a proposal to add it, with one shared reason.
 * Returns how many were proposed.
 */
export const proposeLateAdditions = createValidatedOrgAction(
  proposeLateAdditionsSchema,
  async (supabase, actor, groupId, input): Promise<number> => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can add requirements')

    const all = await getRequirementsForGroup(supabase, groupId, input.termId)
    const late = needsLateReason(
      all.filter((r) => r.stage === 'published').map((r) => r.published_at),
      await getFixWindowHoursDal(supabase, groupId),
      new Date()
    )
    if (!late) {
      throw new UserFacingError('These can be published directly: nothing here needs approval.')
    }
    const open = new Set(
      (await getChangeProposalsDal(supabase, groupId, input.termId))
        .filter((p) => p.status === 'pending')
        .map((p) => p.requirement_id)
    )
    const drafts = all.filter((r) => r.stage === 'draft' && r.is_active && !open.has(r.id))
    if (drafts.length === 0) throw new UserFacingError('There is nothing new to send for approval')

    for (const draft of drafts) {
      const proposalId = await proposeRequirementChangeDal(supabase, draft.id, {}, input.reason)
      const proposal = await proposalInGroup(supabase, groupId, proposalId)
      await askDeciders(
        supabase,
        groupId,
        actor.personId,
        proposalId,
        draft.title,
        proposal.approver === 'exec_board' ? 'vote' : 'decide'
      )
    }
    return drafts.length
  }
)

/** Whoever proposed it, or an admin, takes an open proposal back. */
export const withdrawRequirementChange = createValidatedOrgAction(
  changeProposalIdSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await proposalInGroup(supabase, groupId, input.proposalId)
    await withdrawRequirementChangeDal(supabase, input.proposalId)
  }
)

/** The presiding officer approves or turns down (also to break a tied board vote). */
export const decideRequirementChange = createValidatedOrgAction(
  decideRequirementChangeSchema,
  async (supabase, actor, groupId, input): Promise<'approved' | 'declined'> => {
    const proposal = await proposalInGroup(supabase, groupId, input.proposalId)
    const outcome = await decideRequirementChangeDal(
      supabase,
      input.proposalId,
      input.approve,
      input.note ?? null
    )
    await tellOutcome(supabase, groupId, actor.personId, proposal, outcome)
    return outcome
  }
)

/** A voting member of the executive board votes; the last needed vote decides it. */
export const voteRequirementChange = createValidatedOrgAction(
  voteRequirementChangeSchema,
  async (
    supabase,
    actor,
    groupId,
    input
  ): Promise<'pending' | 'tied' | 'approved' | 'declined'> => {
    const proposal = await proposalInGroup(supabase, groupId, input.proposalId)
    const state = await voteRequirementChangeDal(supabase, input.proposalId, input.vote)
    if (state === 'approved' || state === 'declined') {
      await tellOutcome(supabase, groupId, actor.personId, proposal, state)
    } else if (state === 'tied' && !proposal.tied) {
      await askDeciders(
        supabase,
        groupId,
        actor.personId,
        proposal.id,
        proposal.requirement.title,
        'tie'
      )
    }
    return state
  }
)
