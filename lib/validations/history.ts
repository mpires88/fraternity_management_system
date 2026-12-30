import { z } from 'zod'

export const addPastOfficerSchema = z
  .object({
    /** an existing term that is over, or … */
    term_id: z.string().uuid().nullable(),
    /** … a kind of term and a year, created if it is not there yet */
    definition_id: z.string().uuid().nullable(),
    year: z.number().int().min(1850).max(2200).nullable(),
    position_id: z.string().uuid('Choose the office'),
    person_id: z.string().uuid('Choose the person'),
  })
  .refine((v) => v.term_id || (v.definition_id && v.year), 'Choose the semester')

export const removePastOfficerSchema = z.object({ assignment_id: z.string().uuid() })
