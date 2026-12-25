import { z } from 'zod'
import { isPushEndpoint } from '@/lib/utils/push'

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .max(2000)
    .refine(isPushEndpoint, 'This browser’s notification service is not one the site sends to'),
  p256dh: z.string().min(1).max(300),
  auth: z.string().min(1).max(300),
  user_agent: z.string().max(400).nullable(),
})

export const pushEndpointSchema = z.object({ endpoint: z.string().min(1).max(2000) })

export const pushEnabledSchema = z.object({ enabled: z.boolean() })
