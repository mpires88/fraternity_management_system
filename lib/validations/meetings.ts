import { z } from 'zod'
import {
  CLOSED_AUDIENCES,
  MAX_SECTION_TITLE,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_SECTIONS,
  MINUTES_AUDIENCES,
  SECTION_KINDS,
} from '@/lib/utils/meetings'

const sectionSchema = z.object({
  title: z.string().trim().min(1, 'Every section needs a title').max(MAX_SECTION_TITLE),
  kind: z.enum(SECTION_KINDS),
  is_closed: z.boolean(),
})

export const saveMeetingTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Give the template a name').max(MAX_TEMPLATE_NAME),
  sections: z.array(sectionSchema).min(1, 'Add at least one section').max(MAX_TEMPLATE_SECTIONS),
})
export type SaveMeetingTemplateInput = z.infer<typeof saveMeetingTemplateSchema>

export const archiveMeetingTemplateSchema = z.object({
  id: z.string().uuid(),
  archived: z.boolean(),
})

export const updateCategoryMinutesSchema = z.object({
  id: z.string().uuid(),
  keeps_minutes: z.boolean(),
  /** null = the presiding officer. */
  minutes_position_id: z.string().uuid().nullable(),
  /** null = the built-in template. */
  minutes_template_id: z.string().uuid().nullable(),
  minutes_audience: z.enum(MINUTES_AUDIENCES),
  minutes_audience_status_ids: z.array(z.string().uuid()).max(50),
  minutes_audience_subgroup_id: z.string().uuid().nullable(),
  closed_audience: z.enum(CLOSED_AUDIENCES),
  closed_audience_status_ids: z.array(z.string().uuid()).max(50),
  closed_audience_subgroup_id: z.string().uuid().nullable(),
})
export type UpdateCategoryMinutesInput = z.infer<typeof updateCategoryMinutesSchema>
