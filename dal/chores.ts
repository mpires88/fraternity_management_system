import type { SupabaseClient } from '@supabase/supabase-js'
import { getFullAccessPersonIdsDal } from '@/dal/members'
import { notifyChore } from '@/dal/notification-triggers'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { getHouseManagerPersonIdsDal } from '@/dal/positions'
import type { DbClient, MutationResult } from '@/dal/types'
import { NOTIFICATION_TYPES } from '@/lib/constants/notifications'
import { type ChoreTimerRow, choreTimerNotices } from '@/lib/utils/chore-notices'
import {
  type Chore,
  type ChoreSettings,
  type ChoreSwap,
  type ChoreTurn,
  DEFAULT_CHORE_SETTINGS,
  type Grab,
  type SwapOption,
  type TallyRow,
  type TurnPickup,
} from '@/lib/utils/chores'
import { DEFAULT_TIME_ZONE } from '@/lib/utils/dates'
import { chapterTimeZone } from '@/lib/utils/settings'
import type { AddTurnInput, ChoreInput } from '@/lib/validations/chores'

// The chore tables and functions are newer than the generated types.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const fail = (message: string): MutationResult<void> => ({ success: false, error: message })

/** Records any misses that have come due since anyone last looked. */
export async function settleChoreTurnsDal(supabase: DbClient, groupId: string): Promise<void> {
  await untyped(supabase).rpc('settle_chore_turns', { p_group_id: groupId })
}

/** Fills in scheduled turns two weeks ahead. Does nothing when already done. */
export async function fillChoreTurnsDal(supabase: DbClient, groupId: string): Promise<void> {
  await untyped(supabase).rpc('fill_chore_turns', { p_group_id: groupId })
}

export async function getChoreSettingsDal(
  supabase: DbClient,
  groupId: string
): Promise<ChoreSettings> {
  const { data } = await untyped(supabase)
    .from('chore_settings')
    .select('consequence, open_missed, claim_minutes, swap_mode, pickup_days')
    .eq('group_id', groupId)
    .maybeSingle()
  return data ? { ...DEFAULT_CHORE_SETTINGS, ...(data as ChoreSettings) } : DEFAULT_CHORE_SETTINGS
}

export async function listChoresDal(supabase: DbClient, groupId: string): Promise<Chore[]> {
  const { data } = await untyped(supabase)
    .from('chores')
    .select(
      'id, name, checklist, requires_photo, needs_check, penalty_cents, reward_cents, penalty_tenths, reward_tenths, is_active, repeat_days, follows_pickup, due_time, window_start, close_hours, people_per_turn, rotate, rotation'
    )
    .eq('group_id', groupId)
    .order('name')
  return (data ?? []) as Chore[]
}

type TurnRow = Omit<
  ChoreTurn,
  | 'chore_name'
  | 'checklist'
  | 'person_name'
  | 'partners'
  | 'checked_by_name'
  | 'sent_back_by_name'
  | 'missed_by_hand'
  | 'pickup'
> & {
  missed_by: string | null
  chores: { name: string; checklist: string[] } | null
  person: { full_name: string } | null
  checker: { full_name: string } | null
  sender: { full_name: string } | null
}

const TURN_SELECT =
  'id, chore_id, slot_id, person_id, term_id, opens_at, due_at, closes_at, requires_photo, needs_check, penalty_cents, reward_cents, penalty_tenths, reward_tenths, status, done_at, done_note, checked_at, sent_back_reason, fix_by, missed_at, missed_by, excused_at, excuse_reason, photo_path, chores(name, checklist), person:persons!chore_turns_person_id_fkey(full_name), checker:persons!chore_turns_checked_by_fkey(full_name), sender:persons!chore_turns_sent_back_by_fkey(full_name)'

/**
 * Turns due from `fromIso` on, plus anything earlier that is still open.
 * RLS decides whose: a member gets their own, a house manager everyone's.
 */
export async function listChoreTurnsDal(
  supabase: DbClient,
  groupId: string,
  fromIso: string
): Promise<ChoreTurn[]> {
  const { data } = await untyped(supabase)
    .from('chore_turns')
    .select(TURN_SELECT)
    .eq('group_id', groupId)
    .or(`due_at.gte.${fromIso},status.in.(todo,waiting,sent_back)`)
    .order('due_at')
    .limit(400)
  const rows = (data ?? []) as unknown as TurnRow[]

  // Who shares each turn. A manager already has every row; a member asks
  // for names only, since the other person's turn is not theirs to read.
  const bySlot = new Map<string, { person_id: string; name: string }[]>()
  for (const r of rows) {
    const list = bySlot.get(r.slot_id) ?? []
    list.push({ person_id: r.person_id, name: r.person?.full_name ?? 'Unknown' })
    bySlot.set(r.slot_id, list)
  }
  const { data: partners } = await untyped(supabase).rpc('chore_slot_partners', {
    p_slot_ids: [...bySlot.keys()],
  })
  for (const p of (partners ?? []) as { slot_id: string; full_name: string }[]) {
    const list = bySlot.get(p.slot_id) ?? []
    if (!list.some((x) => x.name === p.full_name)) list.push({ person_id: '', name: p.full_name })
    bySlot.set(p.slot_id, list)
  }

  // Who has taken a missed chore. RLS hands a house manager every claim and
  // anyone else only their own, so for a member this adds nothing they
  // should not have.
  const missedIds = rows.filter((r) => r.status === 'missed').map((r) => r.id)
  const pickups = new Map<string, TurnPickup>()
  if (missedIds.length > 0) {
    const { data: live } = await untyped(supabase)
      .from('chore_pickups')
      .select(
        'id, turn_id, person_id, status, expires_at, done_at, done_note, photo_path, person:persons!chore_pickups_person_id_fkey(full_name)'
      )
      .in('turn_id', missedIds)
      .in('status', ['claimed', 'waiting', 'done'])
    for (const k of (live ?? []) as unknown as (Omit<TurnPickup, 'person_name'> & {
      turn_id: string
      person: { full_name: string } | null
    })[]) {
      const { turn_id, person: who, ...rest } = k
      pickups.set(turn_id, { ...rest, person_name: who?.full_name ?? 'Unknown' })
    }
  }

  return rows.map(({ chores, person, checker, sender, missed_by, ...t }) => ({
    ...t,
    chore_name: chores?.name ?? 'Chore',
    checklist: chores?.checklist ?? [],
    person_name: person?.full_name ?? 'Unknown',
    partners: (bySlot.get(t.slot_id) ?? [])
      .filter((x) => x.person_id !== t.person_id)
      .map((x) => x.name),
    checked_by_name: checker?.full_name ?? null,
    sent_back_by_name: sender?.full_name ?? null,
    missed_by_hand: missed_by != null,
    pickup: pickups.get(t.id) ?? null,
  }))
}

/** Missed chores open to the group, and my own pick-ups. Never says whose chore it was. */
export async function listUpForGrabsDal(supabase: DbClient, groupId: string): Promise<Grab[]> {
  const { data } = await untyped(supabase).rpc('chores_up_for_grabs', { p_group_id: groupId })
  return (data ?? []) as Grab[]
}

/** Managers get everyone's line; anyone else only their own. */
export async function getChoreTallyDal(
  supabase: DbClient,
  groupId: string,
  termId: string | null
): Promise<TallyRow[]> {
  const { data } = await untyped(supabase).rpc('chore_tally', {
    p_group_id: groupId,
    p_term_id: termId,
  })
  return (data ?? []) as TallyRow[]
}

// ── Changes: each is one database function that checks who is asking ─────

async function call(
  supabase: DbClient,
  fn: string,
  args: Record<string, unknown>
): Promise<MutationResult<void>> {
  const { error } = await untyped(supabase).rpc(fn, args)
  return error ? fail(error.message) : { success: true }
}

export function saveChoreSettingsDal(supabase: DbClient, groupId: string, s: ChoreSettings) {
  return call(supabase, 'save_chore_settings', {
    p_group_id: groupId,
    p_consequence: s.consequence,
    p_open_missed: s.open_missed,
    p_claim_minutes: s.claim_minutes,
    p_swap_mode: s.swap_mode,
    p_pickup_days: s.pickup_days,
  })
}

/** Saves the chore, then its schedule, which fills in turns two weeks ahead. */
export async function saveChoreDal(
  supabase: DbClient,
  groupId: string,
  c: ChoreInput
): Promise<MutationResult<void>> {
  const { data: id, error } = await untyped(supabase).rpc('save_chore', {
    p_group_id: groupId,
    p_chore_id: c.id,
    p_name: c.name,
    p_checklist: c.checklist,
    p_requires_photo: c.requires_photo,
    p_needs_check: c.needs_check,
    p_penalty_cents: c.penalty_cents,
    p_reward_cents: c.reward_cents,
    p_penalty_tenths: c.penalty_tenths,
    p_reward_tenths: c.reward_tenths,
    p_is_active: c.is_active,
  })
  if (error || !id) return fail(error?.message ?? 'The chore was not saved')
  return call(supabase, 'save_chore_schedule', {
    p_chore_id: id,
    p_repeat_days: c.schedule.repeat_days,
    p_follows_pickup: c.schedule.follows_pickup,
    p_due_time: c.schedule.due_time,
    p_window_start: c.schedule.window_start,
    p_close_hours: c.schedule.close_hours,
    p_people_per_turn: c.schedule.people_per_turn,
    p_rotate: c.schedule.rotate,
    p_rotation: c.schedule.rotation,
  })
}

export function addChoreTurnDal(supabase: DbClient, t: AddTurnInput) {
  return call(supabase, 'add_chore_turn', {
    p_chore_id: t.chore_id,
    p_person_ids: t.person_ids,
    p_opens_at: t.opens_at,
    p_due_at: t.due_at,
    p_closes_at: t.closes_at,
  })
}

export const removeChoreTurnDal = (supabase: DbClient, turnId: string) =>
  call(supabase, 'remove_chore_turn', { p_turn_id: turnId })
export const markChoreDoneDal = (
  supabase: DbClient,
  turnId: string,
  note: string | null,
  photoPath: string | null
) =>
  call(supabase, 'mark_chore_done', {
    p_turn_id: turnId,
    p_note: note,
    p_photo_path: photoPath,
  })
export const undoChoreDoneDal = (supabase: DbClient, turnId: string) =>
  call(supabase, 'undo_chore_done', { p_turn_id: turnId })
export const checkChoreDal = (supabase: DbClient, turnId: string) =>
  call(supabase, 'check_chore', { p_turn_id: turnId })
export const sendChoreBackDal = (
  supabase: DbClient,
  turnId: string,
  reason: string,
  fixBy: string
) => call(supabase, 'send_chore_back', { p_turn_id: turnId, p_reason: reason, p_fix_by: fixBy })
export const markChoreMissedDal = (supabase: DbClient, turnId: string) =>
  call(supabase, 'mark_chore_missed', { p_turn_id: turnId })
export const excuseChoreDal = (supabase: DbClient, turnId: string, reason: string | null) =>
  call(supabase, 'excuse_chore', { p_turn_id: turnId, p_reason: reason })

export const claimChoreDal = (supabase: DbClient, groupId: string, turnId: string) =>
  call(supabase, 'claim_chore', { p_group_id: groupId, p_turn_id: turnId })
export const giveBackChoreDal = (supabase: DbClient, pickupId: string) =>
  call(supabase, 'give_back_chore', { p_pickup_id: pickupId })
export const markPickupDoneDal = (
  supabase: DbClient,
  pickupId: string,
  note: string | null,
  photoPath: string | null
) =>
  call(supabase, 'mark_pickup_done', {
    p_pickup_id: pickupId,
    p_note: note,
    p_photo_path: photoPath,
  })
export const checkPickupDal = (supabase: DbClient, pickupId: string) =>
  call(supabase, 'check_pickup', { p_pickup_id: pickupId })
export const refusePickupDal = (supabase: DbClient, pickupId: string, reason: string) =>
  call(supabase, 'refuse_pickup', { p_pickup_id: pickupId, p_reason: reason })

/** The group a claim belongs to (readable by its person and house managers). */
export async function getChorePickupGroupDal(
  supabase: DbClient,
  pickupId: string
): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('chore_pickups')
    .select('group_id')
    .eq('id', pickupId)
    .maybeSingle()
  return (data as { group_id: string } | null)?.group_id ?? null
}

/** The group a turn belongs to, so an action can refuse one from elsewhere. */
export async function getChoreTurnGroupDal(
  supabase: DbClient,
  turnId: string
): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('chore_turns')
    .select('group_id')
    .eq('id', turnId)
    .maybeSingle()
  return (data as { group_id: string } | null)?.group_id ?? null
}

const CHORE_PHOTOS_BUCKET = 'chore-photos'

/**
 * A short-lived link to one chore photo (private bucket). Storage rules let
 * only the person who took it and the house managers sign one.
 */
export async function getChorePhotoUrlDal(
  supabase: DbClient,
  path: string
): Promise<string | null> {
  const { data } = await supabase.storage.from(CHORE_PHOTOS_BUCKET).createSignedUrl(path, 5 * 60)
  return data?.signedUrl ?? null
}

// ── Swaps ────────────────────────────────────────────────────────────────

/** Swaps waiting on me, and for a house manager the ones waiting for a yes. */
export async function listOpenChoreSwapsDal(
  supabase: DbClient,
  groupId: string
): Promise<ChoreSwap[]> {
  const { data } = await untyped(supabase).rpc('chore_swaps_open', { p_group_id: groupId })
  return (data ?? []) as ChoreSwap[]
}

/** Other people's coming turns of the same chore that mine could be traded for. */
export async function getChoreSwapOptionsDal(
  supabase: DbClient,
  turnId: string
): Promise<SwapOption[]> {
  const { data } = await untyped(supabase).rpc('chore_swap_options', { p_turn_id: turnId })
  return (data ?? []) as SwapOption[]
}

export const answerChoreSwapDal = (supabase: DbClient, swapId: string, yes: boolean) =>
  call(supabase, 'answer_chore_swap', { p_swap_id: swapId, p_accept: yes })
export const cancelChoreSwapDal = (supabase: DbClient, swapId: string) =>
  call(supabase, 'cancel_chore_swap', { p_swap_id: swapId })
export const decideChoreSwapDal = (supabase: DbClient, swapId: string, yes: boolean) =>
  call(supabase, 'decide_chore_swap', { p_swap_id: swapId, p_approve: yes })

/** The group a swap belongs to (readable by its two people and house managers). */
export async function getChoreSwapGroupDal(
  supabase: DbClient,
  swapId: string
): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('chore_swaps')
    .select('group_id')
    .eq('id', swapId)
    .maybeSingle()
  return (data as { group_id: string } | null)?.group_id ?? null
}

// ── Notices (Phase 29.6) ─────────────────────────────────────────────────

export type ChoreBrief = { person_id: string; status: string; chore_name: string | null }

/** Whose turn it is, where it stands and the chore's name, for a notice. */
export async function getChoreTurnBriefDal(
  supabase: DbClient,
  turnId: string
): Promise<ChoreBrief | null> {
  const { data } = await untyped(supabase)
    .from('chore_turns')
    .select('person_id, status, chores(name)')
    .eq('id', turnId)
    .maybeSingle()
  const row = data as { person_id: string; status: string; chores: { name: string } | null } | null
  return row
    ? { person_id: row.person_id, status: row.status, chore_name: row.chores?.name ?? null }
    : null
}

/** The same for a pick-up. The name is only readable by a house manager. */
export async function getChorePickupBriefDal(
  supabase: DbClient,
  pickupId: string
): Promise<ChoreBrief | null> {
  const { data } = await untyped(supabase)
    .from('chore_pickups')
    .select('person_id, status, chore_turns(chores(name))')
    .eq('id', pickupId)
    .maybeSingle()
  const row = data as {
    person_id: string
    status: string
    chore_turns: { chores: { name: string } | null } | null
  } | null
  return row
    ? {
        person_id: row.person_id,
        status: row.status,
        chore_name: row.chore_turns?.chores?.name ?? null,
      }
    : null
}

export async function getChoreNameDal(supabase: DbClient, choreId: string): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('chores')
    .select('name')
    .eq('id', choreId)
    .maybeSingle()
  return (data as { name: string } | null)?.name ?? null
}

export type ChoreSwapBrief = {
  group_id: string
  status: string
  chore_name: string
  from_person_id: string
  to_person_id: string
  from_name: string
  to_name: string
}

export async function getChoreSwapBriefDal(
  supabase: DbClient,
  swapId: string
): Promise<ChoreSwapBrief | null> {
  const { data } = await untyped(supabase).rpc('chore_swap_brief', { p_swap_id: swapId })
  return (data as ChoreSwapBrief | null) ?? null
}

/** Ask for a swap and hand back its id, so the other brother can be told. */
export async function requestChoreSwapReturningDal(
  supabase: DbClient,
  myTurnId: string,
  theirTurnId: string,
  note: string | null
): Promise<MutationResult<string>> {
  const { data, error } = await untyped(supabase).rpc('request_chore_swap', {
    p_my_turn_id: myTurnId,
    p_their_turn_id: theirTurnId,
    p_note: note,
  })
  if (error || typeof data !== 'string') {
    return { success: false, error: error?.message ?? 'The swap could not be asked for' }
  }
  return { success: true, data }
}

/** House managers and group admins: the people who check chores. */
export async function getChoreManagerIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const [admins, managers] = await Promise.all([
    getFullAccessPersonIdsDal(supabase, groupId),
    getHouseManagerPersonIdsDal(supabase, groupId),
  ])
  return [...new Set([...admins, ...managers])]
}

/**
 * The server's chore timer (service-role client only): records misses and
 * fills in turns for every group, then sends the reminders and notices that
 * have come due. Each is sent once. Returns how many notices went out.
 */
export async function runChoreTimerDal(supabase: DbClient, daily: boolean): Promise<number> {
  const { data, error } = await untyped(supabase).rpc('run_chore_timer', { p_daily: daily })
  const rows = error ? [] : ((data as ChoreTimerRow[] | null) ?? [])
  if (rows.length === 0) return 0
  const zones = new Map<string, string>()
  for (const groupId of new Set(rows.map((r) => r.group_id))) {
    const { effective } = await resolveGroupSettingsDal(supabase, groupId)
    zones.set(groupId, chapterTimeZone(effective))
  }
  const notices = choreTimerNotices(rows, (g) => zones.get(g) ?? DEFAULT_TIME_ZONE)
  const typeOf = {
    coming: NOTIFICATION_TYPES.CHORE_REMINDER,
    open: NOTIFICATION_TYPES.CHORE_REMINDER,
    missed: NOTIFICATION_TYPES.CHORE_UPDATE,
    grabs: NOTIFICATION_TYPES.CHORE_UP_FOR_GRABS,
  } as const
  for (const n of notices) {
    await notifyChore(supabase, n.group_id, [n.person_id], typeOf[n.kind], n.title)
  }
  return notices.length
}
