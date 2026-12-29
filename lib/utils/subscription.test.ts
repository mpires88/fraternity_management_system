import { describe, expect, it } from 'vitest'
import {
  blocksForOneMore,
  blocksNeeded,
  centsToDollars,
  countedWords,
  dollarsToCents,
  formatCents,
  isPeopleLimitError,
  kindSlug,
  minimumApplies,
  monthlyCents,
  peopleCovered,
  peopleLine,
  periodCents,
  planFits,
  priceLine,
  quoteLine,
  seesLine,
  standingLine,
  yearlyLine,
} from './subscription'

const perMember = {
  price_per_member_cents: 300,
  minimum_cents: 7500,
  flat_price_cents: null,
  yearly_months: 10,
}
const flat = {
  price_per_member_cents: null,
  minimum_cents: null,
  flat_price_cents: 5000,
  yearly_months: 10,
}

describe('monthlyCents', () => {
  it('charges per member above the minimum', () => {
    expect(monthlyCents(perMember, 60)).toBe(18000)
  })
  it('charges the minimum for a small group', () => {
    expect(monthlyCents(perMember, 10)).toBe(7500)
    expect(minimumApplies(perMember, 10)).toBe(true)
    expect(minimumApplies(perMember, 25)).toBe(false)
  })
  it('ignores the member count on a flat price', () => {
    expect(monthlyCents(flat, 400)).toBe(5000)
  })
  it('has no charge when there is no price', () => {
    expect(monthlyCents({ ...flat, flat_price_cents: null }, 5)).toBeNull()
  })
})

describe('periodCents', () => {
  it('charges ten months for a year', () => {
    expect(periodCents(perMember, 60, 'yearly')).toBe(180000)
    expect(periodCents(perMember, 60, 'monthly')).toBe(18000)
  })
})

describe('wording', () => {
  it('formats money without needless cents', () => {
    expect(formatCents(300)).toBe('$3')
    expect(formatCents(450)).toBe('$4.50')
    expect(formatCents(180000)).toBe('$1,800')
  })
  it('describes a price', () => {
    expect(priceLine(perMember)).toBe('$3 per member a month, $75 minimum')
    expect(priceLine(flat)).toBe('$50 a month')
    expect(yearlyLine(perMember)).toBe('Paying yearly, 2 months are free.')
    expect(yearlyLine({ ...flat, yearly_months: 12 })).toBe('')
  })
  it('says where a subscription stands', () => {
    const none = { trialEnds: null, renews: null, pastDueSince: null }
    expect(standingLine({ status: 'complimentary', plan_name: null }, none)).toBe(
      'This group is not being charged.'
    )
    expect(
      standingLine({ status: 'trial', plan_name: 'Complete' }, { ...none, trialEnds: 'June 1' })
    ).toBe('Trying Complete free until June 1.')
    expect(
      standingLine(
        { status: 'past_due', plan_name: 'Complete' },
        { ...none, pastDueSince: 'May 3' }
      )
    ).toBe('A payment for Complete has been overdue since May 3.')
  })
})

describe('dollars and cents', () => {
  it('reads typed prices', () => {
    expect(dollarsToCents('3')).toBe(300)
    expect(dollarsToCents(' $4.50 ')).toBe(450)
    expect(dollarsToCents('0.07')).toBe(7)
    expect(dollarsToCents('')).toBeNull()
    expect(dollarsToCents('1.234')).toBeNull()
    expect(dollarsToCents('-1')).toBeNull()
  })
  it('shows cents as typed dollars', () => {
    expect(centsToDollars(300)).toBe('3')
    expect(centsToDollars(450)).toBe('4.50')
    expect(centsToDollars(null)).toBe('')
  })
})

describe('group kinds', () => {
  it('says what a kind sees of the chapter', () => {
    expect(
      seesLine({ can_view_members: true, can_view_events: true, can_view_financials: false })
    ).toBe("Sees the chapter's members and events.")
    expect(seesLine({ can_view_roster_count: true })).toBe("Sees the chapter's member count.")
    expect(seesLine({})).toBe('Sees nothing of the chapter.')
    expect(seesLine(null)).toBe('Sees nothing of the chapter.')
  })
  it('makes a short name from a typed one', () => {
    expect(kindSlug("Parents' Club")).toBe('parents_club')
    expect(kindSlug('  2nd Alumni  Board ')).toBe('nd_alumni_board')
    expect(kindSlug('!!!')).toBe('')
  })
})

describe('people on an add-on group', () => {
  const oversight = { ...flat, included_people: 15, extra_block_size: 10, extra_block_cents: 2000 }

  it('has no limit unless the plan sets one', () => {
    expect(peopleCovered(flat)).toBeNull()
    expect(peopleLine(flat)).toBeNull()
    expect(blocksNeeded(40, flat)).toBe(0)
  })
  it('covers the included people plus approved blocks', () => {
    expect(peopleCovered(oversight)).toBe(15)
    expect(peopleCovered({ ...oversight, approved_extra_blocks: 2 })).toBe(35)
  })
  it('adds approved blocks to the price', () => {
    expect(monthlyCents(oversight, 0)).toBe(5000)
    expect(monthlyCents({ ...oversight, approved_extra_blocks: 2 }, 0)).toBe(9000)
    expect(periodCents({ ...oversight, approved_extra_blocks: 1 }, 0, 'yearly')).toBe(70000)
  })
  it('works out the blocks a head count needs', () => {
    expect(blocksNeeded(15, oversight)).toBe(0)
    expect(blocksNeeded(16, oversight)).toBe(1)
    expect(blocksNeeded(25, oversight)).toBe(1)
    expect(blocksNeeded(26, oversight)).toBe(2)
  })
  it('describes the limit', () => {
    expect(peopleLine(oversight)).toBe('Covers 15 people; each further 10 is $20 a month')
  })
  it('says who is counted when it is everyone', () => {
    expect(
      peopleLine({
        ...oversight,
        included_people: 10,
        extra_block_cents: 1000,
        people_counted: 'everyone',
      })
    ).toBe('Covers 10 current members and officers; each further 10 is $10 a month')
    expect(countedWords('everyone')).toBe('current members and officers')
    expect(countedWords(undefined)).toBe('people who hold an office or an admin role')
  })
  it('offers a plan to the kinds of group it is for', () => {
    expect(planFits({ applies_to: 'any' }, true)).toBe(true)
    expect(planFits({ applies_to: 'any' }, false)).toBe(true)
    expect(planFits({ applies_to: 'primary' }, false)).toBe(false)
    expect(planFits({ applies_to: 'secondary' }, false)).toBe(true)
  })
  it('prices a flat plan the same for a chapter, whatever its size', () => {
    const house = { ...oversight, flat_price_cents: 3000, extra_block_cents: 1000 }
    expect(monthlyCents(house, 58)).toBe(3000)
    expect(monthlyCents({ ...house, approved_extra_blocks: 3 }, 58)).toBe(6000)
  })

  const quote = {
    people_count: 15,
    included_people: 15,
    block_size: 10,
    block_cents: 2000,
    billing_period: 'monthly' as const,
    blocks_now: 0,
    blocks_to: 1,
    covers_now: 15,
    covers_to: 25,
    period_extra_cents: 2000,
    part_charge_cents: 1333,
    renews_on: '2027-03-31',
  }
  it('tells the admin the price from now on and the part-period charge', () => {
    expect(quoteLine(quote, 'March 31, 2027')).toBe(
      'This adds room for 10 more people (25 in all). Extra people will then cost $20 a month. The next bill also carries $13.33 for the rest of this period, up to March 31, 2027.'
    )
  })
  it('says so when nothing is being charged yet', () => {
    expect(quoteLine({ ...quote, part_charge_cents: null }, null)).toMatch(
      /Nothing is charged for it yet\.$/
    )
  })
  it('promises no refund when blocks are given back', () => {
    expect(
      quoteLine({ ...quote, blocks_now: 1, blocks_to: 0, covers_now: 25, covers_to: 15 }, null)
    ).toMatch(/Nothing is refunded/)
  })
})

describe('the in-place prompt', () => {
  const oversight = { ...flat, included_people: 15, extra_block_size: 10, extra_block_cents: 2000 }
  it('recognises the database refusal and nothing else', () => {
    expect(
      isPeopleLimitError(
        "This group's plan covers 15 people who hold an office or an admin role, and this would make 16. An admin of the group can approve more in Settings, under Subscription."
      )
    ).toBe(true)
    expect(
      isPeopleLimitError(
        "PEOPLE_LIMIT: This group's plan covers 10 current members and officers, and this would make 11."
      )
    ).toBe(true)
    expect(isPeopleLimitError('Could not update this membership')).toBe(false)
    expect(isPeopleLimitError(undefined)).toBe(false)
  })
  it('asks for one more block when the plan is full', () => {
    expect(blocksForOneMore(15, oversight)).toBe(1)
    expect(blocksForOneMore(25, { ...oversight, approved_extra_blocks: 1 })).toBe(2)
  })
  it('asks for enough when the group is already well over', () => {
    expect(blocksForOneMore(40, oversight)).toBe(3)
  })
})
