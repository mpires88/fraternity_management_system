import { z } from 'zod'

export const upsertPositionSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, 'Give the position a title').max(80),
  type: z.enum(['exec', 'committee', 'house', 'board', 'other']),
  permission_level: z.enum(['exec', 'officer']),
  officer_selection: z.enum(['elected', 'appointed', 'carried_over']),
  has_budget: z.boolean(),
  has_committee: z.boolean(),
})

export const setCoreOfficeSchema = z.object({
  roleSlug: z.string().min(1).max(60),
  /** An existing position to use; leave out to add the office. */
  positionId: z.string().uuid().nullable().optional(),
})
