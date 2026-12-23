import { describe, expect, it } from 'vitest'
import {
  audienceLabel,
  audienceProblem,
  canBeClosed,
  type MeetingTemplate,
  moveSection,
  publishDaysLabel,
  sectionsSummary,
  type TemplateSection,
  templateProblem,
  usableTemplates,
} from './meetings'

const sec = (title: string, kind: TemplateSection['kind'] = 'general', is_closed = false) => ({
  title,
  kind,
  is_closed,
})

describe('templateProblem', () => {
  const good = [sec('Roll call', 'roll_call'), sec('Last minutes', 'approval'), sec('Business')]
  it('accepts a normal template', () => {
    expect(templateProblem('Board meeting', good)).toBeNull()
  })
  it('needs a name and a section', () => {
    expect(templateProblem('  ', good)).toBe('Give the template a name')
    expect(templateProblem('X', [])).toBe('Add at least one section')
    expect(templateProblem('X', [sec(' ')])).toBe('Every section needs a title')
  })
  it('keeps roll call, approval and reports open', () => {
    for (const kind of ['roll_call', 'approval', 'reports'] as const) {
      expect(templateProblem('X', [sec('A', kind, true)])).toMatch(/always open/)
      expect(canBeClosed(kind)).toBe(false)
    }
    expect(templateProblem('X', [sec('Membership', 'general', true)])).toBeNull()
  })
  it('allows one roll call, first, and one approval', () => {
    expect(templateProblem('X', [sec('A'), sec('Roll', 'roll_call')])).toBe('Roll call comes first')
    expect(templateProblem('X', [sec('R', 'roll_call'), sec('R2', 'roll_call')])).toBe(
      'A template has one roll call'
    )
    expect(templateProblem('X', [sec('A', 'approval'), sec('B', 'approval')])).toBe(
      'A template has one approval of the last minutes'
    )
  })
  it('limits length', () => {
    expect(templateProblem('x'.repeat(61), good)).toMatch(/60 characters/)
    expect(templateProblem('X', [sec('t'.repeat(81))])).toMatch(/80 characters/)
    expect(
      templateProblem(
        'X',
        Array.from({ length: 21 }, (_, i) => sec(`S${i}`))
      )
    ).toMatch(/20/)
  })
})

describe('sections', () => {
  it('summarises with closed ones marked', () => {
    expect(
      sectionsSummary([sec('Roll call', 'roll_call'), sec('Membership', 'general', true)])
    ).toBe('Roll call · Membership (closed)')
  })
  it('moves a section and stops at the ends', () => {
    expect(moveSection(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveSection(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    const list = ['a', 'b']
    expect(moveSection(list, 0, -1)).toBe(list)
    expect(moveSection(list, 1, 1)).toBe(list)
  })
})

describe('usableTemplates', () => {
  const t = (
    id: string,
    name: string,
    group: string | null,
    archived = false
  ): MeetingTemplate => ({
    id,
    name,
    group_id: group,
    archived_at: archived ? '2026-01-01' : null,
    sections: [],
  })
  it('puts the built-in one first and drops archived ones', () => {
    const list = usableTemplates([
      t('1', 'Zeta', 'g'),
      t('2', 'Old', 'g', true),
      t('3', 'Standard', null),
      t('4', 'Alpha', 'g'),
    ])
    expect(list.map((x) => x.name)).toEqual(['Standard', 'Alpha', 'Zeta'])
  })
})

describe('audience', () => {
  const lookups = {
    groupName: 'Epsilon Theta Chapter',
    statuses: [
      { id: 's1', name: 'Active' },
      { id: 's2', name: 'Candidate' },
      { id: 's3', name: 'Alumni' },
    ],
    subgroups: [{ id: 'b1', name: 'Executive Board' }],
  }
  const c = (
    audience: 'group' | 'statuses' | 'subgroup' | 'present',
    status_ids: string[] = [],
    subgroup_id: string | null = null
  ) => ({
    audience,
    status_ids,
    subgroup_id,
  })
  it('says who in words', () => {
    expect(audienceLabel(c('group'), lookups)).toBe('everyone in Epsilon Theta Chapter')
    expect(audienceLabel(c('present'), lookups)).toBe('those who were present')
    expect(audienceLabel(c('subgroup', [], 'b1'), lookups)).toBe('members of Executive Board')
    expect(audienceLabel(c('statuses', ['s1']), lookups)).toBe('members with the status Active')
    expect(audienceLabel(c('statuses', ['s1', 's2', 's3']), lookups)).toBe(
      'members with the status Active, Candidate and Alumni'
    )
  })
  it('is honest about things that are gone', () => {
    expect(audienceLabel(c('subgroup', [], 'zz'), lookups)).toMatch(/no longer there/)
    expect(audienceLabel(c('statuses', ['zz']), lookups)).toMatch(/no longer there/)
  })
  it('needs the detail its kind calls for', () => {
    expect(audienceProblem(c('statuses'))).toBe('Choose at least one status')
    expect(audienceProblem(c('subgroup'))).toBe('Choose a subgroup')
    expect(audienceProblem(c('group'))).toBeNull()
    expect(audienceProblem(c('statuses', ['s1']))).toBeNull()
  })
})

describe('publishDaysLabel', () => {
  it('reads naturally', () => {
    expect([0, 1, 3, 7, 14, 10].map(publishDaysLabel)).toEqual([
      'No deadline',
      '1 day',
      '3 days',
      '1 week',
      '2 weeks',
      '10 days',
    ])
  })
})
