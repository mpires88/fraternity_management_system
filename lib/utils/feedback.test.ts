import { describe, expect, it } from 'vitest'
import {
  type FeedbackItem,
  feedbackOrgs,
  feedbackProblem,
  feedbackSource,
  filterFeedback,
  statusCounts,
} from './feedback'

const item = (over: Partial<FeedbackItem> = {}): FeedbackItem => ({
  id: 'f',
  kind: 'idea',
  message: 'A thought',
  page_path: '/sn-mit/chapter/events',
  roles: ['Brother'],
  user_agent: null,
  status: 'new',
  admin_notes: null,
  status_changed_at: null,
  created_at: '2026-12-22T12:00:00Z',
  sender_name: 'Alex Rivera',
  group_name: 'Chapter',
  org_id: 'o1',
  org_name: 'Epsilon Theta',
  org_code: 'sn-mit',
  ...over,
})

const items = [
  item({ id: 'a' }),
  item({ id: 'b', status: 'planned', kind: 'bug' }),
  item({ id: 'c', status: 'done', org_id: 'o2', org_name: 'Alpha' }),
  item({ id: 'd', status: 'wont_do', org_id: null, org_name: null, group_name: null }),
]

describe('feedbackProblem', () => {
  it('needs a message within the limit', () => {
    expect(feedbackProblem('  ')).toBe('Write a message')
    expect(feedbackProblem('x'.repeat(4001))).toMatch(/4000/)
    expect(feedbackProblem('Fine')).toBeNull()
  })
})

describe('filterFeedback', () => {
  const all = { status: 'all', kind: 'all', org: 'all' } as const
  it('open means not finished', () => {
    expect(filterFeedback(items, { ...all, status: 'open' }).map((i) => i.id)).toEqual(['a', 'b'])
  })
  it('filters by status, kind and chapter together', () => {
    expect(filterFeedback(items, { ...all, status: 'done' }).map((i) => i.id)).toEqual(['c'])
    expect(filterFeedback(items, { ...all, kind: 'bug' }).map((i) => i.id)).toEqual(['b'])
    expect(filterFeedback(items, { ...all, org: 'o1' }).map((i) => i.id)).toEqual(['a', 'b'])
    expect(filterFeedback(items, { ...all, org: 'none' }).map((i) => i.id)).toEqual(['d'])
    expect(filterFeedback(items, { status: 'open', kind: 'bug', org: 'o2' })).toEqual([])
  })
})

describe('statusCounts', () => {
  it('counts each status and the totals', () => {
    expect(statusCounts(items)).toEqual({
      new: 1,
      planned: 1,
      in_progress: 0,
      done: 1,
      wont_do: 1,
      open: 2,
      all: 4,
    })
  })
})

describe('feedbackOrgs and feedbackSource', () => {
  it('lists each chapter once, by name', () => {
    expect(feedbackOrgs(items)).toEqual([
      { id: 'o2', name: 'Alpha' },
      { id: 'o1', name: 'Epsilon Theta' },
    ])
  })
  it('names where feedback came from', () => {
    expect(feedbackSource(items[0])).toBe('Epsilon Theta · Chapter')
    expect(feedbackSource(items[3])).toBe('Outside a chapter')
  })
})
