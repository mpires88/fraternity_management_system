import { z } from 'zod'

export const submitFeedbackSchema = z.object({
  kind: z.enum(['idea', 'friction', 'bug']),
  message: z.string().trim().min(1, 'Write a message').max(4000),
  groupId: z.string().uuid().nullable().optional(),
  pagePath: z.string().max(500).nullable().optional(),
  userAgent: z.string().max(400).nullable().optional(),
})

export const updateFeedbackSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['new', 'planned', 'in_progress', 'done', 'wont_do']),
  notes: z.string().max(4000).nullable().optional(),
})
