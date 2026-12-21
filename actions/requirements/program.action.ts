'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { setProgramManagersDal } from '@/dal/requirement-managers'
import {
  archiveProgramRequirementsDal,
  createProgramDal,
  getProgramByIdDal,
  type ProgramFields,
  updateProgramDal,
} from '@/dal/requirement-programs'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  createProgramSchema,
  programIdSchema,
  updateProgramSchema,
} from '@/lib/validations/requirement'

/**
 * Phase 20.3 "Programs". Only admins create, edit and archive programs
 * (PLAN Phase 20, decision 2). RLS enforces the same; the asserts give a
 * clear denial and check the program belongs to the current group
 * (finding #5).
 */

const ADMIN_ONLY = 'Only group admins can manage programs'

type ProgramInput = ProgramFields & {
  manager_position_ids: string[]
  manager_subgroup_ids: string[]
}

/** Only the audience list that matches "who it is for" is kept. */
function toFields(input: ProgramInput): ProgramFields {
  return {
    name: input.name,
    description: input.description || null,
    firmness: input.firmness,
    earns_label: input.earns_label || null,
    assign_to: input.assign_to,
    audience_role_type_ids: input.assign_to === 'role_types' ? input.audience_role_type_ids : null,
    audience_status_ids: input.assign_to === 'statuses' ? input.audience_status_ids : null,
    audience_position_ids: input.assign_to === 'positions' ? input.audience_position_ids : null,
    audience_subgroup_ids: input.assign_to === 'subgroups' ? input.audience_subgroup_ids : null,
  }
}

async function assertProgramInGroup(
  supabase: DbClient,
  groupId: string,
  programId: string
): Promise<void> {
  const program = await getProgramByIdDal(supabase, programId)
  if (!program || program.group_id !== groupId) {
    throw new UserFacingError('That program is not part of this group')
  }
}

export const createProgram = createValidatedOrgAction(
  createProgramSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    const programId = await createProgramDal(
      supabase,
      groupId,
      input.term_id,
      actor.personId,
      toFields(input)
    )
    if (input.manager_position_ids.length > 0 || input.manager_subgroup_ids.length > 0) {
      await setProgramManagersDal(
        supabase,
        programId,
        actor.personId,
        input.manager_position_ids,
        input.manager_subgroup_ids
      )
    }
  }
)

export const updateProgram = createValidatedOrgAction(
  updateProgramSchema,
  async (supabase, actor, groupId, input): Promise<void> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    await assertProgramInGroup(supabase, groupId, input.id)
    await updateProgramDal(supabase, input.id, toFields(input))
    await setProgramManagersDal(
      supabase,
      input.id,
      actor.personId,
      input.manager_position_ids,
      input.manager_subgroup_ids
    )
  }
)

/** Archives the program and every requirement still active in it. */
export const archiveProgram = createValidatedOrgAction(
  programIdSchema,
  async (supabase, _actor, groupId, input): Promise<number> => {
    await assertGroupAdmin(supabase, groupId, ADMIN_ONLY)
    await assertProgramInGroup(supabase, groupId, input.id)
    const archived = await archiveProgramRequirementsDal(supabase, input.id)
    await updateProgramDal(supabase, input.id, { is_active: false })
    return archived
  }
)
