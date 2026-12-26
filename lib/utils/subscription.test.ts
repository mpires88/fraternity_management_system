import { describe, expect, it } from 'vitest'
import {
  centsToDollars,
  dollarsToCents,
  formatCents,
  kindSlug,
  minimumApplies,
  monthlyCents,
  periodCents,
  priceLine,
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
