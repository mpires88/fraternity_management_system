import { z } from 'zod'
import { EXCUSE_REASON_MAX, EXCUSE_REASON_MIN } from '@/lib/utils/requirement-excuses'
import { LATE_REASON_MAX, LATE_REASON_MIN } from '@/lib/utils/requirement-stage'

const assignToEnum = z.enum([
  'all_active',
  'role_types',
  'statuses',
  'positions',
  'subgroups',
  'custom',
])
const kindEnum = z.enum(['task', 'payment', 'attendance', 'quota', 'attendance_rate'])

export const createRequirementSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().nullable().optional(),
    kind: kindEnum,
    due_at: z.iso
      .datetime({ offset: true, message: 'Must be a date-time with a time zone' })
      .nullable()
      .optional(),
    occurs_at: z.iso
      .datetime({ offset: true, message: 'Must be a date-time with a time zone' })
      .nullable()
      .optional(),
    amount_cents: z.number().int().positive().nullable().optional(),
    quota_target: z.number().positive().nullable().optional(),
    quota_unit: z.string().nullable().optional(),
    requires_verification: z.boolean().optional(),
    /** Who confirms each logged entry (Phase 20.7). */
    entry_confirmation: z.enum(['none', 'runners', 'named_member']).optional(),
    count_each_person_once: z.boolean().optional(),
    /** Attendance rate: the category whose events count; null = all (Phase 20.8b). */
    rate_category_id: z.string().uuid().nullable().optional(),
    assign_to: assignToEnum,
    audience_role_type_ids: z.array(z.string().uuid()).nullable().optional(),
    audience_status_ids: z.array(z.string().uuid()).nullable().optional(),
    audience_position_ids: z.array(z.string().uuid()).nullable().optional(),
    audience_subgroup_ids: z.array(z.string().uuid()).nullable().optional(),
    custom_person_ids: z.array(z.string().uuid()).nullable().optional(),
    /** Who runs it (Phase 20.1): positions and/or subgroups of the same group. */
    manager_position_ids: z.array(z.string().uuid()).optional(),
    manager_subgroup_ids: z.array(z.string().uuid()).optional(),
    term_id: z.string().uuid(),
    /** The program it belongs to, if any (Phase 20.3). */
    program_id: z.string().uuid().nullable().optional(),
  })
  .refine((d) => d.kind !== 'payment' || (d.amount_cents && d.amount_cents > 0), {
    message: 'Payment requires amount_cents',
    path: ['amount_cents'],
  })
  .refine((d) => d.kind !== 'quota' || (d.quota_target && d.quota_target > 0), {
    message: 'Quota requires quota_target',
    path: ['quota_target'],
  })
  .refine(
    (d) =>
      d.kind !== 'attendance_rate' ||
      (d.quota_target != null && d.quota_target >= 1 && d.quota_target <= 100),
    { message: 'Enter a share between 1 and 100', path: ['quota_target'] }
  )

export type CreateRequirementInput = z.infer<typeof createRequirementSchema>

export const updateRequirementSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  due_at: z.iso
    .datetime({ offset: true, message: 'Must be a date-time with a time zone' })
    .nullable()
    .optional(),
  occurs_at: z.iso
    .datetime({ offset: true, message: 'Must be a date-time with a time zone' })
    .nullable()
    .optional(),
  amount_cents: z.number().int().positive().nullable().optional(),
  quota_target: z.number().positive().nullable().optional(),
  quota_unit: z.string().nullable().optional(),
  requires_verification: z.boolean().optional(),
  /** Only while it is a draft, or in the short window after publishing. */
  entry_confirmation: z.enum(['none', 'runners', 'named_member']).optional(),
  count_each_person_once: z.boolean().optional(),
  /** Attendance rate: only while it is a draft, or in the fix window. */
  rate_category_id: z.string().uuid().nullable().optional(),
  /** Who it is for can change only while it is a draft. */
  assign_to: z.enum(['all_active', 'role_types', 'statuses', 'positions', 'subgroups']).optional(),
  audience_role_type_ids: z.array(z.string().uuid()).nullable().optional(),
  audience_status_ids: z.array(z.string().uuid()).nullable().optional(),
  audience_position_ids: z.array(z.string().uuid()).nullable().optional(),
  audience_subgroup_ids: z.array(z.string().uuid()).nullable().optional(),
  /** Admin only. Omit to leave it where it is; null takes it out of its program. */
  program_id: z.string().uuid().nullable().optional(),
  /** Admin only. Omit both to leave who runs it unchanged. */
  manager_position_ids: z.array(z.string().uuid()).optional(),
  manager_subgroup_ids: z.array(z.string().uuid()).optional(),
})

export type UpdateRequirementInput = z.infer<typeof updateRequirementSchema>

// --- Excuses (Phase 20.2) ---

const excuseReason = z
  .string()
  .trim()
  .min(EXCUSE_REASON_MIN, 'Write a short reason')
  .max(EXCUSE_REASON_MAX, 'Keep the reason under 1,000 characters')

export const excuseAssignmentSchema = z.object({
  assignmentId: z.string().uuid(),
  reason: excuseReason,
})

export const requestExcuseSchema = z.object({
  assignmentId: z.string().uuid(),
  reason: excuseReason,
})

export const excuseRequestIdSchema = z.object({ requestId: z.string().uuid() })

export const declineExcuseRequestSchema = z.object({
  requestId: z.string().uuid(),
  note: z.string().trim().max(EXCUSE_REASON_MAX).nullable(),
})

// --- Programs (Phase 20.3) ---

const programFields = {
  name: z.string().trim().min(1, 'Give the program a name').max(120),
  description: z.string().trim().max(2000).nullable(),
  firmness: z.enum(['flexible', 'strict']),
  earns_label: z.string().trim().max(120).nullable(),
  assign_to: z.enum(['all_active', 'role_types', 'statuses', 'positions', 'subgroups']),
  audience_role_type_ids: z.array(z.string().uuid()).nullable(),
  audience_status_ids: z.array(z.string().uuid()).nullable(),
  audience_position_ids: z.array(z.string().uuid()).nullable(),
  audience_subgroup_ids: z.array(z.string().uuid()).nullable(),
  manager_position_ids: z.array(z.string().uuid()),
  manager_subgroup_ids: z.array(z.string().uuid()),
}

export const createProgramSchema = z.object({ term_id: z.string().uuid(), ...programFields })
export const updateProgramSchema = z.object({ id: z.string().uuid(), ...programFields })
export const programIdSchema = z.object({ id: z.string().uuid() })

// --- Publishing (Phase 20.5a) ---

export const publishRequirementsSchema = z.object({
  termId: z.string().uuid(),
  /** Which drafts to publish; omit for every draft of the term. */
  requirementIds: z.array(z.string().uuid()).min(1).max(200).optional(),
  /** Needed when the term already has requirements published on an earlier day. */
  reason: z
    .string()
    .trim()
    .min(LATE_REASON_MIN, 'Write a short reason')
    .max(LATE_REASON_MAX, 'Keep the reason under 500 characters')
    .nullable()
    .optional(),
})

/** Phase 20.5b: change proposals. */
export const proposeRequirementChangeSchema = z.object({
  requirementId: z.string().uuid(),
  /** New values; leave out what stays. Not used when adding a draft late. */
  changes: z
    .object({
      due_at: z.string().datetime({ offset: true }).nullable().optional(),
      occurs_at: z.string().datetime({ offset: true }).nullable().optional(),
      amount_cents: z.number().int().min(0).nullable().optional(),
      quota_target: z.number().positive().nullable().optional(),
      requires_verification: z.boolean().optional(),
    })
    .strict()
    .optional(),
  reason: z.string().trim().min(3, 'Say why this change is needed').max(500),
})

export const proposeLateAdditionsSchema = z.object({
  termId: z.string().uuid(),
  reason: z.string().trim().min(3, 'Say why these are being added now').max(500),
})

export const changeProposalIdSchema = z.object({ proposalId: z.string().uuid() })

export const decideRequirementChangeSchema = z.object({
  proposalId: z.string().uuid(),
  approve: z.boolean(),
  note: z.string().trim().max(500).nullable().optional(),
})

export const voteRequirementChangeSchema = z.object({
  proposalId: z.string().uuid(),
  vote: z.enum(['yes', 'no', 'abstain']),
})
