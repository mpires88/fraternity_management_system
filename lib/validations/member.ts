import { z } from 'zod'

export const inviteMemberSchema = z.object({
  school_email: z.string().email('Valid email required'),
  full_name: z.string().min(1, 'Name is required'),
  role_type_id: z.string().uuid(),
  invite_email: z.string().email().optional(),
})

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>

export const updateMemberSchema = z.object({
  personId: z.string().uuid(),
  full_name: z.string().min(1).optional(),
  first_name: z.string().nullable().optional(),
  last_name: z.string().nullable().optional(),
  preferred_name: z.string().nullable().optional(),
  nickname: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  personal_email: z.string().email().nullable().optional(),
  school_email: z.string().email().nullable().optional(),
  primary_email: z.enum(['school', 'personal']).nullable().optional(),
  school_email_inactive: z.boolean().optional(),
  personal_email_inactive: z.boolean().optional(),
  major: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  role_type_id: z.string().uuid().optional(),
  status_id: z.string().uuid().optional(),
})

export type UpdateMemberInput = z.infer<typeof updateMemberSchema>

export const sendMemberInviteSchema = z.object({
  personId: z.string().uuid(),
  /** another email to address the invite to; the profile's emails always work */
  email: z.string().trim().email('Enter a valid email address').max(254).nullable().optional(),
})

export const acceptInviteSchema = z.object({
  token: z.string().uuid(),
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(8, 'Your password needs at least 8 characters.').max(72),
})

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable()
    .optional()
const optionalEmail = z
  .union([z.literal(''), z.string().trim().email('Enter a valid email address').max(254)])
  .transform((v) => v || null)
  .nullable()
  .optional()
const optionalYear = z
  .union([z.literal(''), z.coerce.number().int().min(1900).max(2100)])
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional()

/** The public form behind a group's open link. */
export const joinRequestSchema = z.object({
  token: z.string().uuid(),
  full_name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address').max(254),
  name_in_school: optionalText(120),
  grad_year: optionalYear,
  old_school_email: optionalEmail,
  old_personal_email: optionalEmail,
  phone: optionalText(40),
  member_number: optionalText(40),
  initiation_year: optionalYear,
  big_name: optionalText(120),
  note: optionalText(1000),
  /** left empty by people; filled in by form-filling robots */
  website: z.string().max(200).optional(),
})
export type JoinRequestInput = z.infer<typeof joinRequestSchema>

export const setJoinLinkSchema = z.object({ action: z.enum(['on', 'off', 'new']) })

export const decideJoinRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('link'),
    requestId: z.string().uuid(),
    personId: z.string().uuid(),
  }),
  z.object({ action: z.literal('decline'), requestId: z.string().uuid() }),
])

export const changeSignInEmailSchema = z
  .object({
    newEmail: z.string().trim().email('Enter a valid email address').max(254),
    confirmEmail: z.string().trim(),
    password: z.string().min(1, 'Enter your password').max(72),
  })
  .refine((v) => v.newEmail.toLowerCase() === v.confirmEmail.toLowerCase(), {
    message: 'The two emails do not match.',
    path: ['confirmEmail'],
  })

export const sendRecoveryLinkSchema = z.object({
  personId: z.string().uuid(),
  email: z.string().trim().email('Enter a valid email address').max(254),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(72),
    newPassword: z.string().min(8, 'Your password needs at least 8 characters.').max(72),
    confirmPassword: z.string(),
    signOutOthers: z.boolean(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'The two new passwords do not match.',
    path: ['confirmPassword'],
  })

export const endSessionSchema = z.object({ sessionId: z.string().uuid() })

export const emailMemberInvitesSchema = z.object({
  personIds: z.array(z.string().uuid()).min(1, 'Pick at least one person').max(100),
  /** another address the link should also work with; only with one person */
  email: z.string().trim().email('Enter a valid email address').max(254).nullish(),
})

export const emailOptionsSchema = z.object({
  invite_emails: z.boolean(),
  declined_emails: z.boolean(),
})

export const emailTemplateSchema = z.object({
  kind: z.enum(['invite', 'declined']),
  /** null puts the original wording back */
  template: z.object({ subject: z.string().max(400), body: z.string().max(8000) }).nullable(),
})
