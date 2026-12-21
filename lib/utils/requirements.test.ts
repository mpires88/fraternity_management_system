import { describe, expect, it } from 'vitest'
import {
  type AudienceContext,
  type AudienceSpec,
  describeAudience,
  expandAudience,
} from './requirements'

const ROLE_ACTIVE = 'role-active'
const ROLE_CANDIDATE = 'role-candidate'
const POS_COMMANDER = 'pos-commander'
const POS_TREASURER = 'pos-treasurer'
const SUB_PLEDGES = 'sub-pledges'
const SUB_EXEC = 'sub-exec'

const ALICE = 'person-alice'
const BOB = 'person-bob'
const CAROL = 'person-carol'
const DAN = 'person-dan'
const EVE = 'person-eve'

const ctx: AudienceContext = {
  members: [
    { person_id: ALICE, role_type_id: ROLE_ACTIVE, status_slug: 'active' },
    { person_id: BOB, role_type_id: ROLE_ACTIVE, status_slug: 'active' },
    { person_id: CAROL, role_type_id: ROLE_CANDIDATE, status_slug: 'active' },
    { person_id: DAN, role_type_id: ROLE_ACTIVE, status_slug: 'expelled' },
    { person_id: EVE, role_type_id: ROLE_ACTIVE, status_slug: 'away' },
  ],
  positionHolders: [
    { person_id: ALICE, position_id: POS_COMMANDER },
    { person_id: BOB, position_id: POS_TREASURER },
  ],
  subgroupMembers: [
    { person_id: CAROL, subgroup_id: SUB_PLEDGES },
    { person_id: ALICE, subgroup_id: SUB_EXEC },
    { person_id: BOB, subgroup_id: SUB_EXEC },
  ],
}

describe('expandAudience', () => {
  it('all_active leaves out expelled, away and alumni members', () => {
    const spec: AudienceSpec = { assign_to: 'all_active' }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(3)
    expect(result).toContain(ALICE)
    expect(result).toContain(BOB)
    expect(result).toContain(CAROL)
    expect(result).not.toContain(EVE)
    expect(result).not.toContain(DAN)
    const withAlumni = {
      ...ctx,
      members: [
        ...ctx.members,
        { person_id: 'p-alum', role_type_id: null, status_slug: 'alumni_brother' },
        { person_id: 'p-prob', role_type_id: null, status_slug: 'probation' },
      ],
    }
    expect(expandAudience(spec, withAlumni)).not.toContain('p-alum')
    expect(expandAudience(spec, withAlumni)).toContain('p-prob')
  })

  it('role_types filters by role type IDs', () => {
    const spec: AudienceSpec = {
      assign_to: 'role_types',
      audience_role_type_ids: [ROLE_CANDIDATE],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toEqual([CAROL])
  })

  it('role_types with multiple IDs returns union', () => {
    const spec: AudienceSpec = {
      assign_to: 'role_types',
      audience_role_type_ids: [ROLE_ACTIVE, ROLE_CANDIDATE],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(4)
    expect(result).toContain(ALICE)
    expect(result).toContain(BOB)
    expect(result).toContain(CAROL)
    expect(result).toContain(EVE)
    expect(result).not.toContain(DAN)
  })

  it('positions resolves current holders', () => {
    const spec: AudienceSpec = {
      assign_to: 'positions',
      audience_position_ids: [POS_COMMANDER],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toEqual([ALICE])
  })

  it('positions with multiple IDs returns union', () => {
    const spec: AudienceSpec = {
      assign_to: 'positions',
      audience_position_ids: [POS_COMMANDER, POS_TREASURER],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(2)
    expect(result).toContain(ALICE)
    expect(result).toContain(BOB)
  })

  it('subgroups resolves subgroup members', () => {
    const spec: AudienceSpec = {
      assign_to: 'subgroups',
      audience_subgroup_ids: [SUB_PLEDGES],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toEqual([CAROL])
  })

  it('subgroups with multiple IDs dedupes across subgroups', () => {
    const spec: AudienceSpec = {
      assign_to: 'subgroups',
      audience_subgroup_ids: [SUB_PLEDGES, SUB_EXEC],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(3)
    expect(result).toContain(ALICE)
    expect(result).toContain(BOB)
    expect(result).toContain(CAROL)
  })

  it('custom returns exactly the specified person IDs', () => {
    const spec: AudienceSpec = {
      assign_to: 'custom',
      custom_person_ids: [BOB, EVE],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(2)
    expect(result).toContain(BOB)
    expect(result).toContain(EVE)
  })

  it('custom deduplicates', () => {
    const spec: AudienceSpec = {
      assign_to: 'custom',
      custom_person_ids: [ALICE, ALICE, BOB],
    }
    const result = expandAudience(spec, ctx)
    expect(result).toHaveLength(2)
  })

  it('role_types excludes expelled members', () => {
    const spec: AudienceSpec = {
      assign_to: 'role_types',
      audience_role_type_ids: [ROLE_ACTIVE],
    }
    const result = expandAudience(spec, ctx)
    expect(result).not.toContain(DAN)
    expect(result).toHaveLength(3)
  })

  it('returns empty when no audience IDs provided', () => {
    const spec: AudienceSpec = { assign_to: 'role_types', audience_role_type_ids: [] }
    expect(expandAudience(spec, ctx)).toEqual([])
  })
})

describe('expandAudience by status', () => {
  const STATUS_ACTIVE = 'status-active'
  const STATUS_CANDIDATE = 'status-candidate'
  const STATUS_EXPELLED = 'status-expelled'
  const byStatus: AudienceContext = {
    members: [
      {
        person_id: ALICE,
        role_type_id: ROLE_ACTIVE,
        status_slug: 'active',
        status_id: STATUS_ACTIVE,
      },
      { person_id: BOB, role_type_id: null, status_slug: 'candidate', status_id: STATUS_CANDIDATE },
      {
        person_id: CAROL,
        role_type_id: null,
        status_slug: 'candidate',
        status_id: STATUS_CANDIDATE,
      },
      { person_id: DAN, role_type_id: null, status_slug: 'expelled', status_id: STATUS_EXPELLED },
      { person_id: EVE, role_type_id: null, status_slug: 'active' },
    ],
    positionHolders: [],
    subgroupMembers: [],
  }

  it('takes everyone with one of the chosen statuses', () => {
    const spec: AudienceSpec = { assign_to: 'statuses', audience_status_ids: [STATUS_CANDIDATE] }
    expect(expandAudience(spec, byStatus).sort()).toEqual([BOB, CAROL].sort())
  })

  it('takes several statuses together', () => {
    const spec: AudienceSpec = {
      assign_to: 'statuses',
      audience_status_ids: [STATUS_CANDIDATE, STATUS_ACTIVE],
    }
    expect(expandAudience(spec, byStatus).sort()).toEqual([ALICE, BOB, CAROL].sort())
  })

  it('is empty when no status is chosen, and skips members without a status', () => {
    expect(expandAudience({ assign_to: 'statuses', audience_status_ids: [] }, byStatus)).toEqual([])
    expect(expandAudience({ assign_to: 'statuses' }, byStatus)).toEqual([])
  })

  it('takes a chosen status at its word', () => {
    const spec: AudienceSpec = { assign_to: 'statuses', audience_status_ids: [STATUS_EXPELLED] }
    expect(expandAudience(spec, byStatus)).toEqual([DAN])
  })
})

describe('describeAudience', () => {
  const names = {
    s1: 'Candidate',
    s2: 'New Member',
    r1: 'Brother',
    p1: 'Commander',
    g1: 'Fall class',
  }

  it('names what was chosen', () => {
    expect(describeAudience({ assign_to: 'statuses', audience_status_ids: ['s1'] }, names)).toBe(
      'Status: Candidate'
    )
    expect(
      describeAudience({ assign_to: 'statuses', audience_status_ids: ['s1', 's2'] }, names)
    ).toBe('Status: Candidate, New Member')
    expect(
      describeAudience({ assign_to: 'role_types', audience_role_type_ids: ['r1'] }, names)
    ).toBe('Role: Brother')
    expect(describeAudience({ assign_to: 'positions', audience_position_ids: ['p1'] }, names)).toBe(
      'Position: Commander'
    )
    expect(describeAudience({ assign_to: 'subgroups', audience_subgroup_ids: ['g1'] }, names)).toBe(
      'Subgroup: Fall class'
    )
  })

  it('falls back to the general wording', () => {
    expect(describeAudience({ assign_to: 'all_active' }, names)).toBe('All active members')
    expect(describeAudience({ assign_to: 'custom' }, names)).toBe('Chosen people')
    expect(describeAudience({ assign_to: 'statuses', audience_status_ids: [] }, names)).toBe(
      'Chosen statuses'
    )
    expect(describeAudience({ assign_to: 'statuses', audience_status_ids: ['gone'] }, names)).toBe(
      'Chosen statuses'
    )
  })
})

describe('expandAudience and the candidate setting', () => {
  const people: AudienceContext = {
    members: [
      { person_id: ALICE, role_type_id: ROLE_ACTIVE, status_slug: 'active' },
      { person_id: BOB, role_type_id: ROLE_CANDIDATE, status_slug: 'candidate' },
      { person_id: DAN, role_type_id: ROLE_ACTIVE, status_slug: 'expelled' },
    ],
    positionHolders: [],
    subgroupMembers: [],
  }

  it('counts candidates as active members unless the chapter said no', () => {
    expect(expandAudience({ assign_to: 'all_active' }, people).sort()).toEqual([ALICE, BOB].sort())
    expect(
      expandAudience(
        { assign_to: 'all_active' },
        { ...people, candidatesCountAsActive: true }
      ).sort()
    ).toEqual([ALICE, BOB].sort())
  })

  it('leaves candidates out of "all active members" when the chapter said no', () => {
    expect(
      expandAudience({ assign_to: 'all_active' }, { ...people, candidatesCountAsActive: false })
    ).toEqual([ALICE])
  })

  it('still reaches candidates through a chosen role', () => {
    expect(
      expandAudience(
        { assign_to: 'role_types', audience_role_type_ids: [ROLE_CANDIDATE] },
        { ...people, candidatesCountAsActive: false }
      )
    ).toEqual([BOB])
  })
})
