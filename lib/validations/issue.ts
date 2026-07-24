import { z } from 'zod'

export const reportIssueSchema = z.object({
  kind: z.enum(['maintenance', 'safety', 'equipment', 'operations', 'other']),
  title: z.string().min(1).max(500),
  description: z.string().max(5000).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'emergency']).default('medium'),
  facility_id: z.string().uuid().nullable().optional(),
  room_id: z.string().uuid().nullable().optional(),
  location_note: z.string().max(500).nullable().optional(),
  photo_paths: z.array(z.string().min(1).max(500)).max(10).nullable().optional(),
})

export const updateIssueStatusSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(['open', 'acknowledged', 'in_progress', 'resolved', 'wont_fix']),
    resolution_note: z.string().max(2000).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (['resolved', 'wont_fix'].includes(v.status) && !v.resolution_note?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['resolution_note'],
        message: 'A resolution note is required when resolving or closing an issue',
      })
    }
  })

export const assignIssueSchema = z.object({
  id: z.string().uuid(),
  assigned_to: z.string().uuid().nullable(),
})

export const escalateIssueSchema = z.object({
  id: z.string().uuid(),
})

export const deleteIssueSchema = z.object({
  id: z.string().uuid(),
})
