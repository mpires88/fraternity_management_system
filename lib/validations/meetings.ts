import { z } from 'zod'
import {
  AGENDA_ITEM_KINDS,
  MAX_AGENDA_SECTIONS,
  MAX_ITEM_NOTE,
  MAX_ITEM_TITLE,
  MAX_SECTION_ITEMS,
} from '@/lib/utils/agenda'
import {
  CLOSED_AUDIENCES,
  MAX_SECTION_TITLE,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_SECTIONS,
  MINUTES_AUDIENCES,
  SECTION_KINDS,
} from '@/lib/utils/meetings'
import { MAX_ITEM_OUTCOME, MAX_RELEASED_NOTE, MAX_SECTION_NOTES } from '@/lib/utils/minutes'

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

const agendaItemSchema = z.object({
  id: z.string().uuid().nullable(),
  title: z.string().trim().min(1, 'Every item needs a title').max(MAX_ITEM_TITLE),
  note: z.string().trim().max(MAX_ITEM_NOTE).nullable(),
  kind: z.enum(AGENDA_ITEM_KINDS),
  poll_id: z.string().uuid().nullable(),
  proposal_id: z.string().uuid().nullable(),
})

export const saveMeetingAgendaSchema = z.object({
  eventId: z.string().uuid(),
  sections: z
    .array(
      z.object({
        id: z.string().uuid().nullable(),
        title: z.string().trim().min(1, 'Every section needs a title').max(MAX_SECTION_TITLE),
        is_closed: z.boolean(),
        items: z.array(agendaItemSchema).max(MAX_SECTION_ITEMS),
      })
    )
    .min(1)
    .max(MAX_AGENDA_SECTIONS),
})
export type SaveMeetingAgendaInput = z.infer<typeof saveMeetingAgendaSchema>

export const startMeetingAgendaSchema = z.object({ eventId: z.string().uuid() })

const eventIdOnly = z.object({ eventId: z.string().uuid() })
export const startMeetingSchema = eventIdOnly
export const endMeetingSchema = eventIdOnly
export const publishMinutesSchema = eventIdOnly
export const unpublishMinutesSchema = eventIdOnly

export const requestAgendaTimeSchema = z.object({
  eventId: z.string().uuid(),
  kind: z.enum(['report', 'topic', 'motion']),
  title: z.string().trim().min(1, 'Say what you need the time for').max(160),
  note: z.string().trim().max(500).nullable().optional(),
})

export const withdrawAgendaRequestSchema = z.object({
  eventId: z.string().uuid(),
  requestId: z.string().uuid(),
})

export const decideAgendaRequestSchema = z
  .object({
    eventId: z.string().uuid(),
    requestId: z.string().uuid(),
    accept: z.boolean(),
    sectionId: z.string().uuid().nullable().optional(),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .refine((d) => (d.accept ? Boolean(d.sectionId) : (d.reason ?? '').length >= 3), {
    message: 'Choose a section to accept, or give a reason to decline',
  })

const motionItem = { eventId: z.string().uuid(), itemId: z.string().uuid() }
const votesCount = z.number().int().min(0).max(99999).nullable().optional()

export const saveMotionSchema = z.object({
  ...motionItem,
  wording: z.string().trim().max(2000).nullable().optional(),
  movedBy: z.string().uuid().nullable().optional(),
  secondedBy: z.string().uuid().nullable().optional(),
  how: z.enum(['voice', 'counted']),
  passing: z.enum(['majority', 'two_thirds']),
  votesFor: votesCount,
  votesAgainst: votesCount,
  votesAbstain: votesCount,
  result: z.enum(['adopted', 'failed', 'tabled', 'withdrawn']).nullable().optional(),
})

export const openMotionVoteSchema = z.object({
  ...motionItem,
  secret: z.boolean(),
  passing: z.enum(['majority', 'two_thirds']),
})

export const motionItemSchema = z.object(motionItem)

export const castMotionVoteSchema = z.object({
  ...motionItem,
  choice: z.enum(['yes', 'no', 'abstain']),
})

export type SaveMotionInput = z.infer<typeof saveMotionSchema>

export const approveMinutesSchema = z.object({
  /** the meeting at which the approval is recorded */
  eventId: z.string().uuid(),
  /** the meeting whose minutes are approved */
  minutesEventId: z.string().uuid(),
  corrections: z.string().trim().max(2000).nullable().optional(),
})

export const unapproveMinutesSchema = z.object({
  eventId: z.string().uuid(),
  minutesEventId: z.string().uuid(),
})

export const addMinutesCorrectionSchema = z.object({
  eventId: z.string().uuid(),
  body: z.string().trim().min(1, 'Write the correction').max(2000),
})

export const setRollCallTakenSchema = z.object({ eventId: z.string().uuid(), taken: z.boolean() })

export const setMeetingTimesSchema = z.object({
  eventId: z.string().uuid(),
  calledToOrderAt: z.string().datetime({ offset: true }),
  adjournedAt: z.string().datetime({ offset: true }).nullable(),
})

export const setMinutesTakerSchema = z.object({
  eventId: z.string().uuid(),
  personId: z.string().uuid().nullable(),
})

export const saveMinutesSchema = z.object({
  eventId: z.string().uuid(),
  sections: z
    .array(
      z.object({
        id: z.string().uuid(),
        notes: z.string().max(MAX_SECTION_NOTES).nullable(),
        released_note: z.string().max(MAX_RELEASED_NOTE).nullable(),
        items: z
          .array(
            z.object({
              id: z.string().uuid(),
              outcome: z.string().max(MAX_ITEM_OUTCOME).nullable(),
            })
          )
          .max(MAX_SECTION_ITEMS),
      })
    )
    .max(MAX_AGENDA_SECTIONS),
})
export type SaveMinutesInput = z.infer<typeof saveMinutesSchema>
