import { z } from 'zod'

export const setOversightAudienceSchema = z.object({
  relationship_id: z.string().uuid(),
  audience: z.enum(['officers', 'admins']),
})

/** Platform admin: start, end or remove a relationship between two groups. */
export const changeRelationshipSchema = z.object({
  relationship_id: z.string().uuid(),
  change: z.enum(['activate', 'end', 'remove']),
})
