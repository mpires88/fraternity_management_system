'use server'

import { createOrgQueryAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import {
  addChoreTurnDal,
  answerChoreSwapDal,
  cancelChoreSwapDal,
  checkChoreDal,
  checkPickupDal,
  claimChoreDal,
  decideChoreSwapDal,
  excuseChoreDal,
  getChorePhotoUrlDal,
  getChorePickupGroupDal,
  getChoreSwapGroupDal,
  getChoreSwapOptionsDal,
  getChoreTurnGroupDal,
  giveBackChoreDal,
  markChoreDoneDal,
  markChoreMissedDal,
  markPickupDoneDal,
  refusePickupDal,
  removeChoreTurnDal,
  requestChoreSwapDal,
  saveChoreDal,
  saveChoreSettingsDal,
  sendChoreBackDal,
  undoChoreDoneDal,
} from '@/dal/chores'
import type { DbClient, MutationResult } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { SwapOption } from '@/lib/utils/chores'
import {
  addTurnSchema,
  choreSchema,
  choreSettingsSchema,
  excuseSchema,
  markDoneSchema,
  photoPathSchema,
  pickupDoneSchema,
  pickupIdSchema,
  refusePickupSchema,
  requestSwapSchema,
  sendBackSchema,
  swapAnswerSchema,
  swapIdSchema,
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
    done(await markChoreDoneDal(supabase, input.turn_id, input.note, input.photo_path))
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

// ── A missed chore, open to the group ───────────────────────────────────

async function assertPickupInGroup(supabase: DbClient, pickupId: string, groupId: string) {
  const owner = await getChorePickupGroupDal(supabase, pickupId)
  if (owner !== groupId) throw new UserFacingError('That chore is not in this group')
}

/** Any member. The database checks membership, the house setting and that it is still open. */
export const claimChore = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, _actor, groupId, input) => {
    done(await claimChoreDal(supabase, groupId, input.turn_id))
  },
  PATHS
)

export const giveBackChore = createValidatedOrgAction(
  pickupIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await giveBackChoreDal(supabase, input.pickup_id))
  },
  PATHS
)

export const markPickupDone = createValidatedOrgAction(
  pickupDoneSchema,
  async (supabase, _actor, groupId, input) => {
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await markPickupDoneDal(supabase, input.pickup_id, input.note, input.photo_path))
  },
  PATHS
)

export const checkPickup = createValidatedOrgAction(
  pickupIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await checkPickupDal(supabase, input.pickup_id))
  },
  PATHS
)

export const refusePickup = createValidatedOrgAction(
  refusePickupSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await refusePickupDal(supabase, input.pickup_id, input.reason))
  },
  PATHS
)

// ── Photos ──────────────────────────────────────────────────────────────

/**
 * A link to view one chore photo, good for five minutes. The storage rules
 * decide who may: the person who took it and the house managers.
 */
export const getChorePhotoUrl = createOrgQueryAction<{ path: string }, string>(
  async (supabase, _actor, groupId, input) => {
    const parsed = photoPathSchema.safeParse(input)
    if (!parsed.success || !parsed.data.path.startsWith(`${groupId}/`)) {
      throw new UserFacingError('That photo is not in this group')
    }
    return getChorePhotoUrlDal(supabase, parsed.data.path)
  },
  'The photo could not be opened'
)

// ── Swaps ───────────────────────────────────────────────────────────────

async function assertSwapInGroup(supabase: DbClient, swapId: string, groupId: string) {
  const owner = await getChoreSwapGroupDal(supabase, swapId)
  if (owner !== groupId) throw new UserFacingError('That swap is not in this group')
}

/** Who my turn could be traded with. Empty unless it is my own turn. */
export const getChoreSwapOptions = createOrgQueryAction<{ turn_id: string }, SwapOption[]>(
  async (supabase, _actor, groupId, input) => {
    const parsed = turnIdSchema.safeParse(input)
    if (!parsed.success) throw new UserFacingError('That turn was not found')
    await assertTurnInGroup(supabase, parsed.data.turn_id, groupId)
    return getChoreSwapOptionsDal(supabase, parsed.data.turn_id)
  }
)

export const requestChoreSwap = createValidatedOrgAction(
  requestSwapSchema,
  async (supabase, _actor, groupId, input) => {
    await assertTurnInGroup(supabase, input.my_turn_id, groupId)
    done(await requestChoreSwapDal(supabase, input.my_turn_id, input.their_turn_id, input.note))
  },
  PATHS
)

export const answerChoreSwap = createValidatedOrgAction(
  swapAnswerSchema,
  async (supabase, _actor, groupId, input) => {
    await assertSwapInGroup(supabase, input.swap_id, groupId)
    done(await answerChoreSwapDal(supabase, input.swap_id, input.yes))
  },
  PATHS
)

export const cancelChoreSwap = createValidatedOrgAction(
  swapIdSchema,
  async (supabase, _actor, groupId, input) => {
    await assertSwapInGroup(supabase, input.swap_id, groupId)
    done(await cancelChoreSwapDal(supabase, input.swap_id))
  },
  PATHS
)

export const decideChoreSwap = createValidatedOrgAction(
  swapAnswerSchema,
  async (supabase, _actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertSwapInGroup(supabase, input.swap_id, groupId)
    done(await decideChoreSwapDal(supabase, input.swap_id, input.yes))
  },
  PATHS
)
