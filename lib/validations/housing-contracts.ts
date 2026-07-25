import { z } from 'zod'

export const createContractPacketSchema = z.object({
  facility_id: z.string().uuid(),
  term_id: z.string().uuid(),
  template_body: z.string().min(1).max(100_000),
  contract_date: z.iso.date(),
  security_deposit: z.string().min(1).max(50),
  rent_amounts: z.record(z.string().uuid(), z.string().min(1).max(50)),
  payment_due_date: z.string().min(1).max(100),
  ac_charge: z.string().min(1).max(50),
  guest_threshold: z.string().min(1).max(50),
  consent_text: z.string().min(1).max(5000),
  create_payment_requirement: z.boolean().default(true),
  payment_requirement_title: z.string().max(255).optional(),
  // Tracking-only payment requirement: a real dollar amount and a real date,
  // so the obligation can actually complete
  payment_amount: z.number().positive().finite().max(99_999).optional(),
  payment_due_at: z.iso.date().nullable().optional(),
})
