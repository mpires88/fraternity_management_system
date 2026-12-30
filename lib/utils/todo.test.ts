import { describe, expect, it } from 'vitest'
import { reachableItems, type WaitingItem, waitingRows, waitingSummary } from './todo'

const item = (over: Partial<WaitingItem>): WaitingItem => ({
  kind: 'verify',
  id: '1',
  ref: 'r1',
  title: 'Service hours',
  who: 'Liam Chen',
  due: null,
  since: '2026-12-01T10:00:00Z',
  ...over,
})
const TODAY = '2026-12-10'
const TZ = 'America/New_York'

describe('waitingRows', () => {
  it('puts overdue first, then by due date, then longest waiting', () => {
    const rows = waitingRows(
      [
        item({ id: 'new', since: '2026-12-09T10:00:00Z' }),
        item({ id: 'old', since: '2026-12-02T10:00:00Z' }),
        item({ id: 'soon', due: '2026-12-12T17:00:00Z' }),
        item({ id: 'late', due: '2026-12-05T17:00:00Z' }),
      ],
      TODAY,
      TZ
    )
    expect(rows.map((r) => r.key)).toEqual([
      'verify-late',
      'verify-soon',
      'verify-old',
      'verify-new',
    ])
    expect(rows[0].overdue).toBe(true)
    expect(rows[0].detail).toBe('Liam Chen submitted this · Was due Sat, Dec 5')
  })
  it('treats an emergency issue as overdue from the start', () => {
    const [row] = waitingRows(
      [item({ kind: 'issue', ref: null, title: 'Burst pipe', who: 'emergency' })],
      TODAY,
      TZ
    )
    expect(row.overdue).toBe(true)
    expect(row.detail).toBe('Assigned to you · Emergency')
    expect(row.path).toBe('/issues')
  })
  it('links each kind to the page where the work is done', () => {
    const paths = waitingRows(
      [
        item({ kind: 'excuse', id: 'a' }),
        item({ kind: 'join_request', id: 'b', ref: null, title: 'Old Grad', who: null }),
        item({ kind: 'minutes', id: 'c', ref: 'e1', title: 'Chapter meeting', who: null }),
        item({ kind: 'transition_note', id: 'd', ref: null, title: 'Treasurer', who: 'Fall 2026' }),
      ],
      TODAY,
      TZ
    ).map((r) => [r.kind, r.path, r.title])
    expect(paths).toEqual([
      ['excuse', '/requirements/r1', 'Service hours'],
      ['join_request', '/members/requests', 'Old Grad asked to join'],
      ['minutes', '/events/e1', 'Chapter meeting'],
      ['transition_note', '/officers/notes', 'Transition note: Treasurer'],
    ])
  })
})

describe('waitingSummary', () => {
  it('names the two biggest kinds and counts the rest', () => {
    const k = (kind: WaitingItem['kind'], n: number) => Array.from({ length: n }, () => ({ kind }))
    expect(waitingSummary([...k('verify', 3), ...k('reimbursement', 1)])).toBe(
      '3 to verify, 1 receipt'
    )
    expect(
      waitingSummary([
        ...k('verify', 3),
        ...k('reimbursement', 2),
        ...k('issue', 1),
        ...k('excuse', 1),
      ])
    ).toBe('3 to verify, 2 receipts and 2 more')
    expect(waitingSummary([])).toBe('')
  })
})

describe('reachableItems', () => {
  const items = [
    item({ kind: 'verify', id: 'a' }),
    item({ kind: 'payment', id: 'b' }),
    item({ kind: 'reimbursement', id: 'c' }),
    item({ kind: 'issue', id: 'd' }),
    item({ kind: 'minutes', id: 'e' }),
    item({ kind: 'join_request', id: 'f' }),
  ]

  it('drops lines whose feature the group cannot open', () => {
    const kept = reachableItems(items, { members: true, issues: true, budget: false })
    expect(kept.map((i) => i.id)).toEqual(['a', 'd', 'f'])
  })

  it('keeps the lines that are in every group whatever is switched on', () => {
    expect(reachableItems(items, null).map((i) => i.id)).toEqual(['a'])
  })
})
