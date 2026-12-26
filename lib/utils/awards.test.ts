import { describe, expect, it } from 'vitest'
import {
  type Award,
  activeAwardTypes,
  awardProblem,
  awardsByYear,
  sortPersonAwards,
  sourceLabel,
} from './awards'

const award = (over: Partial<Award>): Award => ({
  id: 'a',
  award_type_id: 't',
  name: 'Brother of the Year',
  source: 'chapter',
  person_id: 'p',
  person_name: 'Devon Brooks',
  year: 2026,
  note: null,
  ...over,
})

describe('awardsByYear', () => {
  it('lists the newest year first, the group before people, then by name', () => {
    const out = awardsByYear([
      award({ id: '1', year: 2025 }),
      award({ id: '2', person_name: 'Zed' }),
      award({ id: '3', person_name: 'Abe' }),
      award({ id: '4', person_id: null, person_name: null, name: 'Rock Chapter' }),
    ])
    expect(out.map((y) => y.year)).toEqual([2026, 2025])
    expect(out[0].awards.map((a) => a.id)).toEqual(['4', '3', '2'])
  })
})

describe('sortPersonAwards', () => {
  it('is newest first', () => {
    expect(
      sortPersonAwards([award({ id: '1', year: 2024 }), award({ id: '2', year: 2026 })]).map(
        (a) => a.id
      )
    ).toEqual(['2', '1'])
  })
})

describe('activeAwardTypes', () => {
  it('leaves out retired names', () => {
    const t = { source: 'chapter' as const, description: null }
    expect(
      activeAwardTypes([
        { ...t, id: '1', name: 'B', archived: false },
        { ...t, id: '2', name: 'A', archived: false },
        { ...t, id: '3', name: 'C', archived: true },
      ]).map((x) => x.id)
    ).toEqual(['2', '1'])
  })
})

describe('awardProblem', () => {
  it('needs an award and a sensible year', () => {
    expect(awardProblem({ award_type_id: 't', year: 2026 }, 2026)).toBeNull()
    expect(awardProblem({ award_type_id: '', year: 2026 }, 2026)).toMatch(/award/)
    expect(awardProblem({ award_type_id: 't', year: 2030 }, 2026)).toMatch(/ahead/)
    expect(awardProblem({ award_type_id: 't', year: 12 }, 2026)).toMatch(/year/)
  })
})

describe('sourceLabel', () => {
  it('names who gives the award', () => {
    expect(sourceLabel('national')).toBe('From national')
    expect(sourceLabel('chapter', 'board')).toBe('From the board')
  })
})
