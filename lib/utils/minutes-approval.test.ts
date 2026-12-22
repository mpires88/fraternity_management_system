import { describe, expect, it } from 'vitest'
import {
  type ApprovedHere,
  approvalTag,
  approvedHereLine,
  correctionProblem,
  type MinutesApproval,
  notPublishedLine,
} from './minutes-approval'

const approval = (over: Partial<MinutesApproval> = {}): MinutesApproval => ({
  approved_at: null,
  approval: null,
  approved_at_event: null,
  corrections: [],
  approved_here: [],
  to_approve: [],
  ...over,
})

describe('approvalTag', () => {
  it('says not yet approved until they are', () => {
    expect(approvalTag(null)).toEqual({ label: 'Minutes not yet approved', approved: false })
    expect(approvalTag(approval())).toEqual({ label: 'Minutes not yet approved', approved: false })
  })
  it('tells approved from approved as corrected', () => {
    expect(approvalTag(approval({ approved_at: 'x', approval: 'approved' })).label).toBe('Approved')
    expect(approvalTag(approval({ approved_at: 'x', approval: 'corrected' }))).toEqual({
      label: 'Approved as corrected',
      approved: true,
    })
  })
})

describe('approvedHereLine', () => {
  const here = (over: Partial<ApprovedHere> = {}): ApprovedHere => ({
    event_id: 'e',
    title: 'Chapter meeting',
    starts_at: '2026-03-03T23:00:00Z',
    approval: 'approved',
    corrections: null,
    ...over,
  })
  const day = () => 'March 3'
  it('reads as a sentence of the minutes', () => {
    expect(approvedHereLine(here(), day)).toBe('The minutes of March 3 were approved.')
    expect(
      approvedHereLine(here({ approval: 'corrected', corrections: 'The balance was $4,210.' }), day)
    ).toBe('The minutes of March 3 were approved as corrected: The balance was $4,210.')
    expect(approvedHereLine(here({ approval: 'corrected' }), day)).toBe(
      'The minutes of March 3 were approved as corrected.'
    )
  })
})

describe('notPublishedLine', () => {
  const m = { event_id: 'e', title: 'Chapter meeting', starts_at: '2026-03-03T23:00:00Z' }
  it('speaks of now before the meeting and of then after it', () => {
    expect(notPublishedLine(m, () => 'March 3', false)).toBe(
      'The minutes of March 3 are not published yet, so they cannot be approved.'
    )
    expect(notPublishedLine(m, () => 'March 3', true)).toBe(
      'The minutes of March 3 were not published in time to be approved.'
    )
  })
})

describe('correctionProblem', () => {
  it('needs text within the limit', () => {
    expect(correctionProblem('  ')).toBe('Write the correction')
    expect(correctionProblem('x'.repeat(2001))).toMatch(/2000/)
    expect(correctionProblem('The date was wrong')).toBeNull()
  })
})
