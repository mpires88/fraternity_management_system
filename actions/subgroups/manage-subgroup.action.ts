'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getPositionsForGroupDal } from '@/dal/positions'
import {
  addSubgroupMemberDal,
  createSubgroupDal,
  getMyManagedSubgroupIdsDal,
  getSubgroupCoreDal,
  getSubgroupIdOfMembershipDal,
  getSubgroupNamesDal,
  removeSubgroupMemberDal,
  renameSubgroupDal,
  type SubgroupCore,
  setSubgroupArchivedDal,
  setSubgroupMemberVotingDal,
  setSubgroupPositionsDal,
} from '@/dal/subgroups'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { findNameClash } from '@/lib/utils/subgroups'
import {
  addSubgroupMemberSchema,
  createSubgroupSchema,
  removeSubgroupMemberSchema,
  renameSubgroupSchema,
  setMemberVotingSchema,
  setSubgroupPositionsSchema,
  subgroupIdSchema,
} from '@/lib/validations/subgroup'

const ADMIN_ONLY = 'Only group admins can set up subgroups'

/** The subgroup, or a refusal when it is not part of the current group. */
async function subgroupInGroup(
  supabase: DbClient,
  groupId: string,
  subgroupId: string
): Promise<SubgroupCore> {
  const subgroup = await getSubgroupCoreDal(supabase, subgroupId)
  if (!subgroup || subgroup.group_id !== groupId) {
    throw new UserFacingError('That subgroup is not part of this group')
  }
  return subgroup
}

/** Refuses unless the caller may change this subgroup's member list. */
async function assertManagesMembers(supabase: DbClient, subgroup: SubgroupCore): Promise<void> {
  if (subgroup.archived_at) {
    throw new UserFacingError('This subgroup is archived. Bring it back to change its members.')
  }
  const managed = await getMyManagedSubgroupIdsDal(supabase)
  if (!managed.includes(subgroup.id)) {
    throw new UserFacingError(
      subgroup.subgroup_type === 'exec_board'
        ? 'Only group admins can change who is on the executive board'
        : 'Only group admins or the office that leads this subgroup can change its members'
    )
  }
}

export type CreateSubgroupResult =
  | { status: 'created'; slug: string }
  // Subgroups are never duplicated: an archived one with this name comes back instead.
  | { status: 'archived_match'; subgroupId: string; name: string }

export const createSubgroup = createValidatedOrgAction(
  createSubgroupSchema,
  async (supabase, _actor, groupId, input): Promise<CreateSubgroupResult> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    const existing = await getSubgroupNamesDal(supabase, groupId)
    const clash = findNameClash(input.name, existing)
    if (clash?.kind === 'active') {
      throw new UserFacingError(`This group already has a subgroup called ${clash.subgroup.name}`)
    }
    if (clash?.kind === 'archived') {
      return {
        status: 'archived_match',
        subgroupId: clash.subgroup.id,
        name: clash.subgroup.name,
      }
    }
    const slug = await createSubgroupDal(
      supabase,
      groupId,
      input,
      existing.map((s) => s.slug)
    )
    return { status: 'created', slug }
  }
)

export const renameSubgroup = createValidatedOrgAction(
  renameSubgroupSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    await subgroupInGroup(supabase, groupId, input.subgroupId)
    const clash = findNameClash(
      input.name,
      await getSubgroupNamesDal(supabase, groupId),
      input.subgroupId
    )
    if (clash) {
      throw new UserFacingError(
        clash.kind === 'archived'
          ? `An archived subgroup is already called ${clash.subgroup.name}`
          : `This group already has a subgroup called ${clash.subgroup.name}`
      )
    }
    await renameSubgroupDal(supabase, input.subgroupId, input.name)
  }
)

export const archiveSubgroup = createValidatedOrgAction(
  subgroupIdSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    const subgroup = await subgroupInGroup(supabase, groupId, input.subgroupId)
    if (subgroup.is_locked || subgroup.subgroup_type === 'exec_board') {
      throw new UserFacingError(`${subgroup.name} is permanent and cannot be archived`)
    }
    await setSubgroupArchivedDal(supabase, input.subgroupId, true)
  }
)

export const restoreSubgroup = createValidatedOrgAction(
  subgroupIdSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    await subgroupInGroup(supabase, groupId, input.subgroupId)
    await setSubgroupArchivedDal(supabase, input.subgroupId, false)
  }
)

/** Which offices sit on the subgroup: their current holders are members. */
export const setSubgroupPositions = createValidatedOrgAction(
  setSubgroupPositionsSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    const subgroup = await subgroupInGroup(supabase, groupId, input.subgroupId)
    if (subgroup.archived_at) throw new UserFacingError('This subgroup is archived')
    const own = new Set((await getPositionsForGroupDal(supabase, groupId)).map((p) => p.id))
    if (input.positionIds.some((id) => !own.has(id))) {
      throw new UserFacingError('One of those positions is not part of this group')
    }
    await setSubgroupPositionsDal(supabase, input.subgroupId, [...new Set(input.positionIds)])
  }
)

export const addSubgroupMember = createValidatedOrgAction(
  addSubgroupMemberSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    const subgroup = await subgroupInGroup(supabase, groupId, input.subgroupId)
    await assertManagesMembers(supabase, subgroup)
    await addSubgroupMemberDal(supabase, actor.personId, input)
  }
)

export const removeSubgroupMember = createValidatedOrgAction(
  removeSubgroupMemberSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    const subgroupId = await getSubgroupIdOfMembershipDal(supabase, input.membershipId)
    if (!subgroupId) throw new UserFacingError('They are no longer a member')
    const subgroup = await subgroupInGroup(supabase, groupId, subgroupId)
    await assertManagesMembers(supabase, subgroup)
    await removeSubgroupMemberDal(supabase, input.membershipId)
  }
)

/** Voting or non-voting, for someone added by hand. Admins only: it decides votes. */
export const setSubgroupMemberVoting = createValidatedOrgAction(
  setMemberVotingSchema,
  async (supabase, _actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change who votes')
    const subgroupId = await getSubgroupIdOfMembershipDal(supabase, input.membershipId)
    if (!subgroupId) throw new UserFacingError('They are no longer a member')
    await subgroupInGroup(supabase, groupId, subgroupId)
    await setSubgroupMemberVotingDal(supabase, input.membershipId, input.is_voting)
  }
)
