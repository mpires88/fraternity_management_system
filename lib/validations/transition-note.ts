import { z } from 'zod'
import { TRANSITION_NOTE_MAX } from '@/lib/utils/transition-notes'

export const saveTransitionNoteSchema = z.object({
  position_id: z.string().uuid(),
  term_id: z.string().uuid(),
  body: z.string().trim().min(1, 'Write something before saving').max(TRANSITION_NOTE_MAX),
})
export type SaveTransitionNoteInput = z.infer<typeof saveTransitionNoteSchema>
