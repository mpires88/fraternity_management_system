import { z } from 'zod'

export const turnoverPositionsSchema = z.object({
  next_term_id: z.string().uuid(),
  holders: z
    .array(
      z.object({
        position_id: z.string().uuid(),
        person_id: z.string().uuid(),
        is_acting: z.boolean().optional(),
      })
    )
    .max(200),
})
