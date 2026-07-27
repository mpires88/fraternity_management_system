import { z } from 'zod'

export const invitePlatformAdminSchema = z.object({
  email: z.string().email().max(255),
})

export const revokePlatformAdminSchema = z.object({
  admin_id: z.string().uuid(),
})
