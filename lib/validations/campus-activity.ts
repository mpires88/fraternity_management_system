import { z } from 'zod'

const monthStart = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'Pick a month and year')

export const saveCampusActivitySchema = z.object({
  /** omitted = a new entry */
  id: z.string().uuid().optional(),
  organization: z.string().trim().min(1, 'Enter the organization').max(120),
  /** null = a member with no position */
  role: z.string().trim().max(120).nullable(),
  started_on: monthStart,
  /** null = still involved */
  ended_on: monthStart.nullable(),
})
export type SaveCampusActivityInput = z.infer<typeof saveCampusActivitySchema>

export const deleteCampusActivitySchema = z.object({ id: z.string().uuid() })
