import { describe, expect, it } from 'vitest'
import {
  type AgendaItem,
  type AgendaSection,
  agendaProblem,
  agendaToSave,
  canMoveSection,
  closedReaders,
  plannedVotes,
  voteLabel,
} from './agenda'

const item = (over: Partial<AgendaItem> = {}): AgendaItem => ({
  id: null,
  title: 'Budget',
  note: null,
  kind: 'topic',
  poll_id: null,
  proposal_id: null,
  ...over,
})
const section = (over: Partial<AgendaSection> = {}): AgendaSection => ({
  id: null,
  title: 'New business',
  kind: 'general',
  is_closed: false,
  items: [],
  ...over,
})
const rollCall = section({ title: 'Roll call', kind: 'roll_call' })

describe('agendaProblem', () => {
  it('accepts an ordinary agenda', () => {
    expect(agendaProblem([rollCall, section({ items: [item()] })])).toBeNull()
  })
  it('needs a section', () => {
    expect(agendaProblem([])).toMatch(/at least one/)
  })
  it('needs titles', () => {
    expect(agendaProblem([section({ title: ' ' })])).toMatch(/section needs a title/)
    expect(agendaProblem([section({ items: [item({ title: '' })] })])).toMatch(
      /item in New business/
    )
  })
  it('keeps roll call first and empty', () => {
    expect(agendaProblem([section(), rollCall])).toBe('Roll call comes first')
    expect(agendaProblem([{ ...rollCall, items: [item()] }])).toBe('Roll call has no items')
  })
  it('keeps the fixed sections open', () => {
    expect(
      agendaProblem([section({ title: 'Officer reports', kind: 'reports', is_closed: true })])
    ).toBe('Officer reports is always open')
    expect(agendaProblem([section({ is_closed: true })])).toBeNull()
  })
  it('needs a poll or a change to be chosen', () => {
    expect(agendaProblem([section({ items: [item({ kind: 'poll' })] })])).toMatch(/which poll/)
    expect(agendaProblem([section({ items: [item({ kind: 'proposal' })] })])).toMatch(
      /requirement change/
    )
    expect(agendaProblem([section({ items: [item({ kind: 'poll', poll_id: 'p' })] })])).toBeNull()
  })
})

describe('canMoveSection', () => {
  const list = [rollCall, section({ title: 'A' }), section({ title: 'B' })]
  it('never moves roll call or anything above it', () => {
    expect(canMoveSection(list, 0, 1)).toBe(false)
    expect(canMoveSection(list, 1, -1)).toBe(false)
  })
  it('moves the others within the list', () => {
    expect(canMoveSection(list, 1, 1)).toBe(true)
    expect(canMoveSection(list, 2, -1)).toBe(true)
    expect(canMoveSection(list, 2, 1)).toBe(false)
  })
})

describe('plannedVotes and voteLabel', () => {
  it('lists the votes in order and marks the closed ones', () => {
    const sections = [
      section({ items: [item(), item({ title: 'Buy a grill', kind: 'motion' })] }),
      section({
        is_closed: true,
        items: [item({ title: 'Candidates', kind: 'poll', poll_id: 'p' })],
      }),
    ]
    expect(plannedVotes(sections)).toEqual([
      { title: 'Buy a grill', closed: false },
      { title: 'Candidates', closed: true },
    ])
  })
  it('labels each kind', () => {
    expect(voteLabel(item())).toBeNull()
    expect(voteLabel(item({ kind: 'motion' }))).toBe('Vote')
    expect(voteLabel(item({ kind: 'poll', poll_state: 'published' }))).toBe('Vote in the app')
    expect(voteLabel(item({ kind: 'poll', poll_state: 'closed' }))).toBe('Vote closed')
    expect(voteLabel(item({ kind: 'proposal', proposal_status: 'pending' }))).toBe(
      'Requirement change'
    )
    expect(voteLabel(item({ kind: 'proposal', proposal_status: 'approved' }))).toBe('Approved')
  })
})

describe('closedReaders', () => {
  const base = { exists: true, can_edit: false, keeps_minutes: true }
  it('defaults to those present', () => {
    expect(closedReaders(base, 'Epsilon Theta')).toBe('those who are present')
  })
  it('names statuses and subgroups', () => {
    expect(
      closedReaders(
        {
          ...base,
          closed_audience: { audience: 'statuses', status_ids: ['a'], subgroup_id: null },
          closed_statuses: [{ id: 'a', name: 'Active' }],
        },
        'Epsilon Theta'
      )
    ).toBe('members with the status Active')
    expect(
      closedReaders(
        {
          ...base,
          closed_audience: { audience: 'subgroup', status_ids: [], subgroup_id: 's' },
          closed_subgroup: { id: 's', name: 'Executive Board' },
        },
        'Epsilon Theta'
      )
    ).toBe('members of Executive Board')
  })
})

describe('agendaToSave', () => {
  it('trims, drops empty notes and unlinks what the kind does not use', () => {
    const out = agendaToSave([
      section({
        title: ' New business ',
        items: [item({ title: ' Budget ', note: '  ', poll_id: 'p' })],
      }),
    ])
    expect(out[0].title).toBe('New business')
    expect(out[0].items[0]).toEqual({
      id: null,
      title: 'Budget',
      note: null,
      kind: 'topic',
      poll_id: null,
      proposal_id: null,
    })
  })
})
