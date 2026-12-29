import { z } from 'zod'
import { CONSEQUENCES, SWAP_MODES } from '@/lib/utils/chores'

const instant = z.string().datetime({ offset: true })

const day = z.number().int().min(0).max(6)

export const choreSettingsSchema = z.object({
  consequence: z.enum(CONSEQUENCES),
  open_missed: z.boolean(),
  claim_minutes: z.number().int().min(5).max(1440),
  swap_mode: z.enum(SWAP_MODES),
  pickup_days: z.array(day).max(7),
})

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
export const scheduleSchema = z.object({
  repeat_days: z.array(day).max(7),
  follows_pickup: z.boolean(),
  due_time: clock,
  window_start: clock.nullable(),
  close_hours: z.number().int().min(0).max(336).nullable(),
  people_per_turn: z.number().int().min(1).max(10),
  rotate: z.boolean(),
  rotation: z.array(z.string().uuid()).max(200),
})

export const choreSchema = z
  .object({
    id: z.string().uuid().nullable(),
    name: z.string().trim().min(1, 'Name the chore').max(80),
    checklist: z.array(z.string().trim().min(1).max(120)).max(12),
    requires_photo: z.boolean(),
    needs_check: z.boolean(),
    penalty_cents: z.number().int().min(0).max(100_000),
    reward_cents: z.number().int().min(0).max(100_000),
    penalty_tenths: z.number().int().min(0).max(10_000),
    reward_tenths: z.number().int().min(0).max(10_000),
    is_active: z.boolean(),
    schedule: scheduleSchema,
  })
  .refine(
    (c) =>
      c.schedule.rotation.length > 0 ||
      (!c.schedule.follows_pickup && c.schedule.repeat_days.length === 0),
    { message: 'Choose who does this chore.' }
  )
  .refine(
    (c) =>
      (c.reward_cents === 0 || c.reward_cents < c.penalty_cents) &&
      (c.reward_tenths === 0 || c.reward_tenths < c.penalty_tenths),
    {
      message: 'The reward for picking up a chore must be smaller than the penalty for missing it.',
    }
  )
export type ChoreInput = z.infer<typeof choreSchema>

export const addTurnSchema = z
  .object({
    chore_id: z.string().uuid(),
    person_ids: z.array(z.string().uuid()).min(1, 'Choose who does it').max(20),
    opens_at: instant.nullable(),
    due_at: instant,
    closes_at: instant.nullable(),
  })
  .refine((t) => !t.opens_at || t.opens_at < t.due_at, {
    message: 'The window has to open before it closes.',
  })
  .refine((t) => !t.closes_at || t.closes_at >= t.due_at, {
    message: 'The final closing time cannot be before the deadline.',
  })
export type AddTurnInput = z.infer<typeof addTurnSchema>

export const turnIdSchema = z.object({ turn_id: z.string().uuid() })
const photoPath = z
  .string()
  .max(300)
  .regex(/^[0-9a-f-]{36}\/(turn|pickup)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/)
export const photoPathSchema = z.object({ path: photoPath })

export const markDoneSchema = z.object({
  turn_id: z.string().uuid(),
  note: z.string().trim().max(500).nullable(),
  photo_path: photoPath.nullable(),
})
export const sendBackSchema = z.object({
  turn_id: z.string().uuid(),
  reason: z.string().trim().min(1, 'Say what needs fixing').max(500),
  fix_by: instant,
})
export const excuseSchema = z.object({
  turn_id: z.string().uuid(),
  /** null takes the excuse away */
  reason: z.string().trim().min(1).max(500).nullable(),
})

export const pickupIdSchema = z.object({ pickup_id: z.string().uuid() })
export const pickupDoneSchema = z.object({
  pickup_id: z.string().uuid(),
  note: z.string().trim().max(500).nullable(),
  photo_path: photoPath.nullable(),
})
export const refusePickupSchema = z.object({
  pickup_id: z.string().uuid(),
  reason: z.string().trim().min(1, 'Say what was not done').max(500),
})

export const requestSwapSchema = z.object({
  my_turn_id: z.string().uuid(),
  their_turn_id: z.string().uuid(),
  note: z.string().trim().max(500).nullable(),
})
export const swapIdSchema = z.object({ swap_id: z.string().uuid() })
export const swapAnswerSchema = z.object({ swap_id: z.string().uuid(), yes: z.boolean() })
