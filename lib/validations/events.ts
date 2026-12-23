import { z } from 'zod'

const dateTime = z.iso.datetime({ offset: true, message: 'Must be a date-time with a time zone' })

const eventFields = {
  title: z.string().trim().min(1, 'Give the event a name').max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  location: z.string().trim().max(200).nullable().optional(),
  starts_at: dateTime,
  ends_at: dateTime.nullable().optional(),
  category_id: z.string().uuid({ message: 'Choose a category' }),
  takes_attendance: z.boolean(),
}

const endsAfterStart = (d: { starts_at: string; ends_at?: string | null }) =>
  !d.ends_at || new Date(d.ends_at).getTime() > new Date(d.starts_at).getTime()

export const createEventSchema = z
  .object(eventFields)
  .refine(endsAfterStart, { message: 'The end must be after the start', path: ['ends_at'] })

export const updateEventSchema = z
  .object({ id: z.string().uuid(), ...eventFields })
  .refine(endsAfterStart, { message: 'The end must be after the start', path: ['ends_at'] })

export const upsertEventCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Give the category a name').max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  takes_attendance: z.boolean(),
  run_by_position_id: z.string().uuid().nullable(),
})

export const archiveEventCategorySchema = z.object({
  id: z.string().uuid(),
  archived: z.boolean(),
})

export const markAttendanceSchema = z
  .object({
    eventId: z.string().uuid(),
    personIds: z.array(z.string().uuid()).min(1).max(500),
    status: z.enum(['present', 'excused', 'absent']),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .refine((d) => d.status !== 'excused' || (d.note ?? '').length >= 3, {
    message: 'Write the reason for the excused absence',
    path: ['note'],
  })

export const eventIdSchema = z.object({ eventId: z.string().uuid() })

export const attendanceTimeSchema = z.object({
  eventId: z.string().uuid(),
  personId: z.string().uuid(),
  what: z.enum(['late', 'left']),
  on: z.boolean(),
})

export const checkInSchema = z.object({
  eventId: z.string().uuid(),
  code: z.string().trim().min(1, 'Enter the code').max(20),
})

export type CreateEventInput = z.infer<typeof createEventSchema>
export type UpdateEventInput = z.infer<typeof updateEventSchema>
