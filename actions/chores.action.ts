'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import {
  addChoreTurnDal,
  checkChoreDal,
  excuseChoreDal,
  getChoreTurnGroupDal,
  markChoreDoneDal,
  markChoreMissedDal,
  removeChoreTurnDal,
  saveChoreDal,
  saveChoreSettingsDal,
  sendChoreBackDal,
  undoChoreDoneDal,
} from '@/dal/chores'
import type { DbClient, MutationResult } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  addTurnSchema,
  choreSchema,
  choreSettingsSchema,
  excuseSchema,
  markDoneSchema,
  sendBackSchema,
  turnIdSchema,
} from '@/lib/validations/chores'

const PATHS = { revalidatePaths: ['/housing/chores'] }

/** House managers and group admins (the same people the database lets through). */
async function assertHouseManager(supabase: DbClient, groupId: string): Promise<void> {
  const { data } = await supabase.rpc('get_my_module_admin_group_ids', {
    p_module: 'house_manager',
  })
  if (!((data as string[] | null) ?? []).includes(groupId)) {
    throw new UserFacingError('Only a house manager or group admin can do this')
  }
}

/** The turn must be one this person can see, in the group they are working in. */
async function assertTurnInGroup(supabase: DbClient, turnId: string, groupId: string) {
  const owner = await getChoreTurnGroupDal(supabase, turnId)
  if (owner !== groupId) throw new UserFacingError('That chore is not in this group')
}

function done(result: MutationResult<void>): void {
  if (!result.success) throw new UserFacingError(result.error)
}

// ── House managers ──────────────────────────────────────────────────────

export const saveChoreSettings = createValidatedOrgAction(
  choreSettingsSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    done(await saveChoreSettingsDal(supabase, groupId, input))
  },
  PATHS
)

export const saveChore = createValidatedOrgAction(
  choreSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    done(await saveChoreDal(supabase, groupId, input))
  },
  PATHS
)

export const addChoreTurn = createValidatedOrgAction(
  addTurnSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    done(await addChoreTurnDal(supabase, input))
  },
  PATHS
)

export const removeChoreTurn = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await removeChoreTurnDal(supabase, input.turn_id))
  },
  PATHS
)

export const checkChore = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await checkChoreDal(supabase, input.turn_id))
  },
  PATHS
)

export const sendChoreBack = createValidatedOrgAction(
  sendBackSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await sendChoreBackDal(supabase, input.turn_id, input.reason, input.fix_by))
  },
  PATHS
)

export const markChoreMissed = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await markChoreMissedDal(supabase, input.turn_id))
  },
  PATHS
)

export const excuseChore = createValidatedOrgAction(
  excuseSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await excuseChoreDal(supabase, input.turn_id, input.reason))
  },
  PATHS
)

// ── The person whose turn it is ─────────────────────────────────────────

export const markChoreDone = createValidatedOrgAction(
  markDoneSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await markChoreDoneDal(supabase, input.turn_id, input.note))
  },
  PATHS
)

export const undoChoreDone = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await undoChoreDoneDal(supabase, input.turn_id))
  },
  PATHS
)
