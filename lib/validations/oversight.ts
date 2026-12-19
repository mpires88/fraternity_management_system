import { z } from 'zod'

export const setOversightAudienceSchema = z.object({
  relationship_id: z.string().uuid(),
  audience: z.enum(['officers', 'admins']),
})
