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
  getChoreManagerIdsDal,
  getChoreNameDal,
  getChorePhotoUrlDal,
  getChorePickupBriefDal,
  getChorePickupGroupDal,
  getChoreSwapBriefDal,
  getChoreSwapGroupDal,
  getChoreSwapOptionsDal,
  getChoreTurnBriefDal,
  getChoreTurnGroupDal,
  giveBackChoreDal,
  markChoreDoneDal,
  markChoreMissedDal,
  markPickupDoneDal,
  refusePickupDal,
  removeChoreTurnDal,
  requestChoreSwapReturningDal,
  saveChoreDal,
  saveChoreSettingsDal,
  sendChoreBackDal,
  undoChoreDoneDal,
} from '@/dal/chores'
import { notifyChore } from '@/dal/notification-triggers'
import type { DbClient, MutationResult } from '@/dal/types'
import { NOTIFICATION_TYPES } from '@/lib/constants/notifications'
import { UserFacingError } from '@/lib/errors'
import { swapAnswerTitles, withReason } from '@/lib/utils/chore-notices'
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

// ── Notices (Phase 29.6). Best-effort: a notice never fails the action. ──

const { CHORE_UPDATE, CHORE_TO_CHECK, CHORE_SWAP } = NOTIFICATION_TYPES

/** Tell the person whose turn it is what a house manager did with it. */
async function tellTurnOwner(
  supabase: DbClient,
  groupId: string,
  turnId: string,
  actorId: string,
  title: (choreName: string) => string
) {
  const brief = await getChoreTurnBriefDal(supabase, turnId)
  if (!brief || brief.person_id === actorId) return
  await notifyChore(
    supabase,
    groupId,
    [brief.person_id],
    CHORE_UPDATE,
    title(brief.chore_name ?? 'Your chore')
  )
}

/** Tell the house managers (not the person acting) something waits on them. */
async function tellManagers(
  supabase: DbClient,
  groupId: string,
  actorId: string,
  type: typeof CHORE_TO_CHECK | typeof CHORE_SWAP,
  title: string
) {
  const ids = (await getChoreManagerIdsDal(supabase, groupId)).filter((id) => id !== actorId)
  await notifyChore(supabase, groupId, ids, type, title)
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
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    done(await addChoreTurnDal(supabase, input))
    const name = await getChoreNameDal(supabase, input.chore_id)
    await notifyChore(
      supabase,
      groupId,
      input.person_ids.filter((id) => id !== actor.personId),
      CHORE_UPDATE,
      `You have a chore: ${name ?? 'see Chores'}`
    )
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
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await checkChoreDal(supabase, input.turn_id))
    await tellTurnOwner(
      supabase,
      groupId,
      input.turn_id,
      actor.personId,
      (n) => `${n} was checked off`
    )
  },
  PATHS
)

export const sendChoreBack = createValidatedOrgAction(
  sendBackSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await sendChoreBackDal(supabase, input.turn_id, input.reason, input.fix_by))
    await tellTurnOwner(supabase, groupId, input.turn_id, actor.personId, (n) =>
      withReason(`${n} was sent back`, input.reason)
    )
  },
  PATHS
)

export const markChoreMissed = createValidatedOrgAction(
  turnIdSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await markChoreMissedDal(supabase, input.turn_id))
    await tellTurnOwner(
      supabase,
      groupId,
      input.turn_id,
      actor.personId,
      (n) => `${n} was marked missed`
    )
  },
  PATHS
)

export const excuseChore = createValidatedOrgAction(
  excuseSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await excuseChoreDal(supabase, input.turn_id, input.reason))
    await tellTurnOwner(
      supabase,
      groupId,
      input.turn_id,
      actor.personId,
      (n) => `Your miss on ${n} was excused`
    )
  },
  PATHS
)

// ── The person whose turn it is ─────────────────────────────────────────

export const markChoreDone = createValidatedOrgAction(
  markDoneSchema,
  async (supabase, actor, groupId, input) => {
    await assertTurnInGroup(supabase, input.turn_id, groupId)
    done(await markChoreDoneDal(supabase, input.turn_id, input.note, input.photo_path))
    const brief = await getChoreTurnBriefDal(supabase, input.turn_id)
    if (brief?.status === 'waiting') {
      await tellManagers(
        supabase,
        groupId,
        actor.personId,
        CHORE_TO_CHECK,
        `${brief.chore_name ?? 'A chore'} is waiting for a check`
      )
    }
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

async function tellPicker(
  supabase: DbClient,
  groupId: string,
  pickupId: string,
  actorId: string,
  title: (choreName: string) => string
) {
  const brief = await getChorePickupBriefDal(supabase, pickupId)
  if (!brief || brief.person_id === actorId) return
  await notifyChore(
    supabase,
    groupId,
    [brief.person_id],
    CHORE_UPDATE,
    title(brief.chore_name ?? 'a chore')
  )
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
  async (supabase, actor, groupId, input) => {
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await markPickupDoneDal(supabase, input.pickup_id, input.note, input.photo_path))
    const brief = await getChorePickupBriefDal(supabase, input.pickup_id)
    if (brief?.status === 'waiting') {
      await tellManagers(
        supabase,
        groupId,
        actor.personId,
        CHORE_TO_CHECK,
        'A picked-up chore is waiting for a check'
      )
    }
  },
  PATHS
)

export const checkPickup = createValidatedOrgAction(
  pickupIdSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await checkPickupDal(supabase, input.pickup_id))
    await tellPicker(
      supabase,
      groupId,
      input.pickup_id,
      actor.personId,
      (n) => `Your pick-up of ${n} was checked off`
    )
  },
  PATHS
)

export const refusePickup = createValidatedOrgAction(
  refusePickupSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertPickupInGroup(supabase, input.pickup_id, groupId)
    done(await refusePickupDal(supabase, input.pickup_id, input.reason))
    await tellPicker(supabase, groupId, input.pickup_id, actor.personId, (n) =>
      withReason(`Your pick-up of ${n} was not accepted`, input.reason)
    )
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
    const asked = await requestChoreSwapReturningDal(
      supabase,
      input.my_turn_id,
      input.their_turn_id,
      input.note
    )
    if (!asked.success) throw new UserFacingError(asked.error)
    const s = await getChoreSwapBriefDal(supabase, asked.data)
    if (s) {
      await notifyChore(
        supabase,
        groupId,
        [s.to_person_id],
        CHORE_SWAP,
        `${s.from_name} asks to swap ${s.chore_name} turns with you`
      )
    }
  },
  PATHS
)

export const answerChoreSwap = createValidatedOrgAction(
  swapAnswerSchema,
  async (supabase, actor, groupId, input) => {
    await assertSwapInGroup(supabase, input.swap_id, groupId)
    done(await answerChoreSwapDal(supabase, input.swap_id, input.yes))
    const s = await getChoreSwapBriefDal(supabase, input.swap_id)
    if (s) {
      const titles = swapAnswerTitles(s.status, s)
      if (titles.asker) {
        await notifyChore(supabase, groupId, [s.from_person_id], CHORE_SWAP, titles.asker)
      }
      if (titles.managers) {
        await tellManagers(supabase, groupId, actor.personId, CHORE_SWAP, titles.managers)
      }
    }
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
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    await assertSwapInGroup(supabase, input.swap_id, groupId)
    done(await decideChoreSwapDal(supabase, input.swap_id, input.yes))
    const s = await getChoreSwapBriefDal(supabase, input.swap_id)
    if (s) {
      await notifyChore(
        supabase,
        groupId,
        [s.from_person_id, s.to_person_id].filter((id) => id !== actor.personId),
        CHORE_SWAP,
        input.yes
          ? `Your swap of ${s.chore_name} was OK'd. The turns have switched.`
          : `Your swap of ${s.chore_name} was not OK'd. Your turn is still yours.`
      )
    }
  },
  PATHS
)
