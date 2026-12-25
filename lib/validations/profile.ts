import { z } from 'zod'
import { isValidTimeZone } from '@/lib/utils/dates'

export const updateProfileSchema = z.object({
  preferred_name: z.string().nullable().optional(),
  nickname: z.string().nullable().optional(),
  personal_email: z.string().email().nullable().optional(),
  primary_email: z.enum(['school', 'personal']).nullable().optional(),
  school_email_inactive: z.boolean().optional(),
  personal_email_inactive: z.boolean().optional(),
  phone: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  profile_photo: z.string().nullable().optional(),
  // IANA name; null = use the device's zone (Phase 19)
  time_zone: z.string().max(64).refine(isValidTimeZone, 'Unknown time zone').nullable().optional(),
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
