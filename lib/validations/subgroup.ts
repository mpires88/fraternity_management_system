import { z } from 'zod'

const id = z.string().uuid()
const name = z.string().trim().min(1, 'Give it a name').max(80, 'Keep the name under 80 characters')

export const createSubgroupSchema = z.object({
  name,
  // The executive board is made at setup; family lines are not made by hand.
  subgroup_type: z.enum([
    'committee',
    'new_member_class',
    'house_residents',
    'ad_hoc',
    'advisory_board',
  ]),
  membership_type: z.enum(['appointed', 'elected', 'open', 'invite_only']).optional(),
  is_private: z.boolean().optional(),
})

export const renameSubgroupSchema = z.object({ subgroupId: id, name })
export const subgroupIdSchema = z.object({ subgroupId: id })

export const addSubgroupMemberSchema = z.object({
  subgroupId: id,
  personId: id,
  is_voting: z.boolean().optional(),
})

export const removeSubgroupMemberSchema = z.object({ membershipId: id })
export const setMemberVotingSchema = z.object({ membershipId: id, is_voting: z.boolean() })

export const setSubgroupPositionsSchema = z.object({
  subgroupId: id,
  positionIds: z.array(id).max(100),
})
