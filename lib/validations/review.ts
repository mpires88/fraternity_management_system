import { z } from 'zod'

export const decideReviewCaseSchema = z
  .object({
    caseId: z.string().uuid(),
    decision: z.enum(['no_action', 'new_deadline', 'follow_up', 'status_change']),
    note: z.string().trim().min(3, 'Write a note explaining the decision').max(2000),
    /** ISO instant: the new deadline, or the follow-up's due date */
    dueAt: z.string().datetime({ offset: true }).nullable().optional(),
    followUpKind: z.enum(['task', 'payment']).nullable().optional(),
    followUpTitle: z.string().trim().min(3).max(200).nullable().optional(),
    followUpAmountCents: z.number().int().positive().max(10_000_000).nullable().optional(),
    statusId: z.string().uuid().nullable().optional(),
  })
  .refine((d) => !['new_deadline', 'follow_up'].includes(d.decision) || Boolean(d.dueAt), {
    message: 'Choose a date',
    path: ['dueAt'],
  })
  .refine((d) => d.decision !== 'follow_up' || (d.followUpKind && d.followUpTitle), {
    message: 'A follow-up needs a title',
    path: ['followUpTitle'],
  })
  .refine(
    (d) => d.decision !== 'follow_up' || d.followUpKind !== 'payment' || d.followUpAmountCents,
    { message: 'Enter the amount of the fine', path: ['followUpAmountCents'] }
  )
  .refine((d) => d.decision !== 'status_change' || Boolean(d.statusId), {
    message: 'Choose the new status',
    path: ['statusId'],
  })

export type DecideReviewCaseInput = z.infer<typeof decideReviewCaseSchema>
