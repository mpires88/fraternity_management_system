import { describe, expect, it } from 'vitest'
import {
  effectiveManagerNames,
  groupByProgram,
  type ProgramRow,
  programProgress,
} from './requirement-programs'

const program = (id: string, name: string, managers: string[] = []): ProgramRow => ({
  id,
  term_id: 't1',
  name,
  description: null,
  firmness: 'flexible',
  earns_label: null,
  assign_to: 'all_active',
  audience_role_type_ids: null,
  audience_status_ids: null,
  audience_position_ids: null,
  audience_subgroup_ids: null,
  is_active: true,
  managers: managers.map((m) => ({ position_id: m, subgroup_id: null, name: m })),
})

const programs = [program('p2', 'New Member Program'), program('p1', 'Chapter obligations')]

describe('groupByProgram', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
  const map = { a: 'p1', b: 'p2', c: null, d: 'gone' }

  it('puts requirements under their programs in name order, loose ones last', () => {
    const sections = groupByProgram(items, map, programs)
    expect(sections.map((s) => s.program?.name ?? null)).toEqual([
      'Chapter obligations',
      'New Member Program',
      null,
    ])
    expect(sections[0].items.map((i) => i.id)).toEqual(['a'])
    expect(sections[2].items.map((i) => i.id)).toEqual(['c', 'd'])
  })

  it('drops empty programs unless asked to keep them', () => {
    const only = [{ id: 'a' }]
    expect(groupByProgram(only, map, programs).map((s) => s.program?.id)).toEqual(['p1'])
    expect(groupByProgram(only, map, programs, true).map((s) => s.program?.id)).toEqual([
      'p1',
      'p2',
    ])
  })

  it('gives one empty loose section when there is nothing at all', () => {
    expect(groupByProgram([], {}, [])).toEqual([{ program: null, items: [] }])
  })
})

describe('programProgress', () => {
  it('counts done and excused across each program the member is in', () => {
    const progress = programProgress(
      [
        { requirement_id: 'a', status: 'complete' },
        { requirement_id: 'a2', status: 'waived' },
        { requirement_id: 'a3', status: 'pending' },
        { requirement_id: 'c', status: 'complete' },
      ],
      { a: 'p1', a2: 'p1', a3: 'p1', c: null },
      programs
    )
    expect(progress).toHaveLength(1)
    expect(progress[0]).toMatchObject({ done: 2, total: 3 })
    expect(progress[0].program.id).toBe('p1')
  })
})

describe('effectiveManagerNames', () => {
  const withManagers = program('p1', 'Chapter obligations', ['Treasurer'])

  it('uses the requirement\u2019s own offices when it names any', () => {
    expect(effectiveManagerNames(['Commander'], withManagers)).toEqual({
      names: ['Commander'],
      fromProgram: false,
    })
  })
  it('falls back to the program\u2019s', () => {
    expect(effectiveManagerNames([], withManagers)).toEqual({
      names: ['Treasurer'],
      fromProgram: true,
    })
  })
  it('is empty when neither names anyone', () => {
    expect(effectiveManagerNames([], null)).toEqual({ names: [], fromProgram: false })
  })
})
