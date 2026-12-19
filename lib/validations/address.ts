import { z } from 'zod'
import { ADDRESS_KINDS } from '@/lib/utils/addresses'

const field = z.string().trim().max(200).nullable().optional()

export const saveAddressSchema = z.object({
  personId: z.string().uuid(),
  kind: z.enum(ADDRESS_KINDS),
  street_address: field,
  street_address_2: field,
  city: field,
  state: field,
  zip_code: z.string().trim().max(20).nullable().optional(),
  country: field,
  /** true = the person moved: keep the old address as history. */
  moved: z.boolean().default(false),
})

export type SaveAddressInput = z.infer<typeof saveAddressSchema>
