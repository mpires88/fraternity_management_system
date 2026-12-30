import { z } from 'zod'
import { NATIONAL_CODE, SCHOOL_CODE } from '@/lib/utils/org-codes'

export const nationalCodeSchema = z.object({
  id: z.string().uuid(),
  code: z.string().regex(NATIONAL_CODE, 'A national code is exactly three letters.'),
})

export const schoolCodeSchema = z.object({
  id: z.string().uuid(),
  code: z
    .string()
    .regex(SCHOOL_CODE, 'A school code is two to six letters or digits, starting with a letter.'),
})

export const rebuildChapterCodeSchema = z.object({ id: z.string().uuid() })
