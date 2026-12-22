import { describe, expect, it } from 'vitest'

import {
  changedRules,
  describeChanges,
  proposalActions,
  proposalBefore,
  proposalStatusLabel,
  tallyLabel,
  tallyVotes,
} from './requirement-proposals'

const rules = {
  due_at: '2027-04-01T03:59:59.000Z',
  occurs_at: null,
  amount_cents: 15000,
  quota_target: 10,
  requires_verification: false,
}
const date = (iso: string) => iso.slice(0, 10)

describe('changedRules', () => {
  it('keeps only what differs', () => {
    expect(changedRules(rules, { ...rules })).toEqual({})
    expect(
      changedRules(rules, { ...rules, quota_target: 12, requires_verification: true })
    ).toEqual({ quota_target: 12, requires_verification: true })
  })

  it('compares dates as instants, not as text', () => {
    expect(changedRules(rules, { ...rules, due_at: '2027-03-31T23:59:59-04:00' })).toEqual({})
    expect(changedRules(rules, { ...rules, due_at: null })).toEqual({ due_at: null })
  })
})

describe('describeChanges', () => {
  it('puts each change into from and to', () => {
    expect(
      describeChanges(
        rules,
        { due_at: '2027-03-15T03:59:59.000Z', quota_target: 12, requires_verification: true },
        { date, quotaUnit: 'hours' }
      )
    ).toEqual([
      { label: 'Due date', from: '2027-04-01', to: '2027-03-15' },
      { label: 'Target', from: '10 hours', to: '12 hours' },
      { label: 'Officer confirmation', from: 'Off', to: 'On' },
    ])
  })

  it('shows money in dollars and a missing value as None', () => {
    expect(describeChanges(rules, { amount_cents: 17550 }, { date })).toEqual([
      { label: 'Amount', from: '$150', to: '$175.50' },
    ])
    expect(
      describeChanges(rules, { occurs_at: '2027-03-01T05:00:00.000Z' }, { date })[0]
    ).toMatchObject({ from: 'None' })
  })
})

describe('proposalBefore', () => {
  const after = { ...rules, amount_cents: 17550 }

  it('reads the requirement as it stands while the proposal is open', () => {
    expect(proposalBefore({ status: 'pending', previous: rules }, after)).toBe(after)
  })

  it('reads the rules as they were once it is decided', () => {
    const before = proposalBefore({ status: 'approved', previous: rules }, after)
    expect(describeChanges(before, { amount_cents: 17550 }, { date })).toEqual([
      { label: 'Amount', from: '$150', to: '$175.50' },
    ])
  })

  it('falls back to the requirement when nothing was kept', () => {
    expect(proposalBefore({ status: 'approved', previous: null }, after)).toBe(after)
  })
})

describe('tallyVotes', () => {
  it('counts only people who have a vote now, each once', () => {
    const t = tallyVotes(
      ['a', 'b', 'c'],
      [
        { person_id: 'a', vote: 'yes' },
        { person_id: 'b', vote: 'no' },
        { person_id: 'gone', vote: 'yes' },
      ]
    )
    expect(t).toEqual({ voters: 3, yes: 1, no: 1, abstain: 0 })
    expect(tallyLabel(t)).toBe('1 yes, 1 no · 2 of 3 have voted')
    expect(tallyLabel({ voters: 3, yes: 0, no: 0, abstain: 1 })).toBe(
      '0 yes, 0 no, 1 abstaining · 1 of 3 has voted'
    )
  })
})

describe('proposalActions', () => {
  const me = { personId: 'me', isAdmin: false, isPresiding: false, isBoardVoter: false }
  const open = { status: 'pending', tied: false, proposed_by: 'other' } as const

  it('the presiding officer decides when that is the rule', () => {
    const p = { ...open, approver: 'presiding_officer' } as const
    expect(proposalActions(p, { ...me, isPresiding: true })).toEqual({
      decide: true,
      vote: false,
      withdraw: false,
    })
    expect(proposalActions(p, { ...me, isBoardVoter: true }).vote).toBe(false)
  })

  it('board members vote; the presiding officer steps in only on a tie', () => {
    const p = { ...open, approver: 'exec_board' } as const
    const both = { ...me, isPresiding: true, isBoardVoter: true }
    expect(proposalActions(p, both)).toEqual({ decide: false, vote: true, withdraw: false })
    expect(proposalActions({ ...p, tied: true }, both).decide).toBe(true)
  })

  it('an admin or whoever proposed it can withdraw; nothing once decided', () => {
    const p = { ...open, approver: 'exec_board' } as const
    expect(proposalActions(p, { ...me, isAdmin: true }).withdraw).toBe(true)
    expect(proposalActions({ ...p, proposed_by: 'me' }, me).withdraw).toBe(true)
    expect(
      proposalActions({ ...p, status: 'approved' }, { ...me, isAdmin: true, isBoardVoter: true })
    ).toEqual({ decide: false, vote: false, withdraw: false })
  })
})

describe('proposalStatusLabel', () => {
  it('says who it is waiting for', () => {
    expect(proposalStatusLabel({ status: 'pending', approver: 'exec_board', tied: false })).toBe(
      'Waiting for the executive board'
    )
    expect(proposalStatusLabel({ status: 'pending', approver: 'exec_board', tied: true })).toBe(
      'Tied: waiting for the presiding officer'
    )
    expect(proposalStatusLabel({ status: 'declined', approver: 'exec_board', tied: false })).toBe(
      'Turned down'
    )
  })
})
