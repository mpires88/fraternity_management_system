import { z } from 'zod'

export const saveAwardTypeSchema = z.object({
  /** omitted = a new name */
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Enter the name of the award').max(120),
  source: z.enum(['chapter', 'national']),
  description: z.string().trim().max(500).nullable(),
})
export type SaveAwardTypeInput = z.infer<typeof saveAwardTypeSchema>

export const archiveAwardTypeSchema = z.object({ id: z.string().uuid(), archived: z.boolean() })

export const giveAwardSchema = z.object({
  award_type_id: z.string().uuid('Choose the award'),
  /** null = the group itself */
  person_id: z.string().uuid().nullable(),
  year: z.number().int().min(1850).max(2200),
  note: z.string().trim().max(500).nullable(),
})
export type GiveAwardInput = z.infer<typeof giveAwardSchema>

export const removeAwardSchema = z.object({ id: z.string().uuid() })

export const awardOfficesSchema = z.object({
  /** the offices whose holders may give awards; every other office is switched off */
  positionIds: z.array(z.string().uuid()).max(200),
})
