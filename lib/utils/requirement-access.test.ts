import { describe, expect, it } from 'vitest'
import {
  canActOnAssignment,
  joinNames,
  NO_REQUIREMENT_ACCESS,
  resolveRequirementAccess,
} from './requirement-access'

const mine = { runIds: ['run', 'chair'], chairedIds: ['chair'] }

describe('resolveRequirementAccess', () => {
  it('gives an admin everything, named or not', () => {
    expect(resolveRequirementAccess('other', true, NO_REQUIREMENT_ACCESS)).toEqual({
      canRun: true,
      canEdit: true,
      canAdmin: true,
    })
  })

  it('lets a committee member run but not edit', () => {
    expect(resolveRequirementAccess('run', false, mine)).toEqual({
      canRun: true,
      canEdit: false,
      canAdmin: false,
    })
  })

  it('lets the chair run and edit, but not do admin work', () => {
    expect(resolveRequirementAccess('chair', false, mine)).toEqual({
      canRun: true,
      canEdit: true,
      canAdmin: false,
    })
  })

  it('gives nothing on a requirement the person does not run', () => {
    expect(resolveRequirementAccess('other', false, mine)).toEqual({
      canRun: false,
      canEdit: false,
      canAdmin: false,
    })
  })

  it('treats a chaired requirement as run even if the run list omits it', () => {
    const access = resolveRequirementAccess('chair', false, { runIds: [], chairedIds: ['chair'] })
    expect(access.canRun).toBe(true)
  })
})

describe('canActOnAssignment', () => {
  const runner = resolveRequirementAccess('run', false, mine)
  const admin = resolveRequirementAccess('run', true, NO_REQUIREMENT_ACCESS)
  const nobody = resolveRequirementAccess('other', false, mine)

  it('lets someone who runs it act on other people', () => {
    expect(canActOnAssignment(runner, 'me', 'them')).toBe(true)
  })

  it('never lets someone who runs it act on their own assignment', () => {
    expect(canActOnAssignment(runner, 'me', 'me')).toBe(false)
  })

  it('leaves admins unrestricted', () => {
    expect(canActOnAssignment(admin, 'me', 'me')).toBe(true)
  })

  it('refuses everyone else', () => {
    expect(canActOnAssignment(nobody, 'me', 'them')).toBe(false)
  })
})

describe('joinNames', () => {
  it('joins names the way a sentence would', () => {
    expect(joinNames([])).toBe('')
    expect(joinNames(['Treasurer'])).toBe('Treasurer')
    expect(joinNames(['Treasurer', 'Service Committee'])).toBe('Treasurer and Service Committee')
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C')
  })
})
