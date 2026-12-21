import { z } from 'zod'

// NUMERIC(10,2): cap the magnitude and reject sub-cent precision so Postgres
// never silently rounds a validated amount
const moneyAmount = z.number().positive().finite().max(99_999_999.99).multipleOf(0.01)

export const submitReimbursementSchema = z.object({
  amount: moneyAmount,
  description: z.string().min(1).max(1000),
  occurred_on: z.iso.date(),
  receipt_paths: z.array(z.string().min(1).max(500)).max(10).nullable().optional(),
  proposal_id: z.string().uuid().nullable().optional(),
  term_id: z.string().uuid().nullable().optional(),
})

// How a request is filed across budget lines; an empty list clears the split
const allocationsSchema = z
  .array(z.object({ line_item_id: z.string().uuid(), amount: moneyAmount }))
  .max(25)

export const approveReimbursementSchema = z.object({
  id: z.string().uuid(),
  allocations: allocationsSchema.optional(),
})

export const setReimbursementAllocationsSchema = z.object({
  id: z.string().uuid(),
  allocations: allocationsSchema,
})

export const sendBackReimbursementSchema = z.object({
  id: z.string().uuid(),
  note: z.string().trim().min(1, 'Say what should change').max(2000),
})

export const rejectReimbursementSchema = z.object({
  id: z.string().uuid(),
  note: z.string().max(2000).nullable().optional(),
})

export const reimburseSchema = z.object({
  id: z.string().uuid(),
  note: z.string().max(2000).nullable().optional(),
  external_ref: z.string().max(200).nullable().optional(),
})

export const applyCreditSchema = z.object({
  id: z.string().uuid(),
  assignment_id: z.string().uuid(),
  note: z.string().max(2000).nullable().optional(),
})

export const withdrawReimbursementSchema = z.object({
  id: z.string().uuid(),
})
