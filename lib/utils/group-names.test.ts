import { describe, expect, it } from 'vitest'
import {
  chapterFullName,
  chapterName,
  groupNames,
  groupNamesFromContext,
  groupRowName,
  nationalShortName,
  publicGroupName,
} from './group-names'

describe('nationalShortName', () => {
  it.each([
    ['Sigma Nu Fraternity, Inc.', 'Sigma Nu'],
    ['Alpha Phi Alpha Fraternity, Inc.', 'Alpha Phi Alpha'],
    ['Delta Gamma Fraternity', 'Delta Gamma'],
    ['Kappa Alpha Theta Sorority', 'Kappa Alpha Theta'],
    ['Alpha Chi Omega National Fraternity', 'Alpha Chi Omega'],
    ['Pi Beta Phi Fraternity International', 'Pi Beta Phi'],
    ['Kappa Alpha Order', 'Kappa Alpha Order'],
    ['Sigma Nu', 'Sigma Nu'],
    ['Fraternity', 'Fraternity'],
  ])('%s -> %s', (stored, shown) => {
    expect(nationalShortName(stored)).toBe(shown)
  })
})

describe('chapterName', () => {
  it('joins the organization and its primary group', () => {
    expect(chapterName('Epsilon Theta', 'Chapter')).toBe('Epsilon Theta Chapter')
    expect(chapterName('Beta Nu', 'Colony')).toBe('Beta Nu Colony')
  })
  it('does not double up', () => {
    expect(chapterName('Epsilon Theta Chapter', 'Chapter')).toBe('Epsilon Theta Chapter')
    expect(chapterName('Epsilon Theta', 'Epsilon Theta Chapter')).toBe('Epsilon Theta Chapter')
    expect(chapterName('Alpha Beta Chapter', 'Active Chapter')).toBe('Alpha Beta Chapter')
  })
  it('falls back to "Chapter" when the primary group is unknown', () => {
    expect(chapterName('Epsilon Theta')).toBe('Epsilon Theta Chapter')
    expect(chapterName('Epsilon Theta', null)).toBe('Epsilon Theta Chapter')
  })
})

describe('chapterFullName', () => {
  it('adds the national', () => {
    expect(chapterFullName('Epsilon Theta', 'Sigma Nu Fraternity, Inc.', 'Chapter')).toBe(
      'Epsilon Theta Chapter of Sigma Nu'
    )
  })
  it('works without a national', () => {
    expect(chapterFullName('Epsilon Theta', null, 'Chapter')).toBe('Epsilon Theta Chapter')
  })
})

describe('groupNames', () => {
  const base = { orgName: 'Epsilon Theta', parentName: 'Sigma Nu Fraternity, Inc.' }
  it('primary group: chapter name, national underneath', () => {
    expect(groupNames({ ...base, groupName: 'Chapter', isPrimary: true })).toEqual({
      short: 'Epsilon Theta Chapter',
      context: 'Sigma Nu',
      full: 'Epsilon Theta Chapter of Sigma Nu',
    })
  })
  it('other group: own name, chapter underneath', () => {
    expect(
      groupNames({ ...base, groupName: 'SNHC', isPrimary: false, primaryGroupName: 'Chapter' })
    ).toEqual({ short: 'SNHC', context: 'Epsilon Theta Chapter of Sigma Nu', full: 'SNHC' })
  })
  it('no national', () => {
    expect(groupNames({ orgName: 'Epsilon Theta', groupName: 'Chapter', isPrimary: true })).toEqual(
      { short: 'Epsilon Theta Chapter', context: null, full: 'Epsilon Theta Chapter' }
    )
  })
})

describe('groupNamesFromContext', () => {
  const g = (id: string, name: string, is_primary: boolean, organization_id = 'o1') => ({
    group: { id, name, is_primary, organization_id },
  })
  it('finds the primary group among the person’s groups in the same organization', () => {
    const names = groupNamesFromContext({
      group: g('g2', 'SNHC', false).group,
      org: { id: 'o1', name: 'Beta Nu' },
      parentOrg: { name: 'Sigma Nu Fraternity, Inc.' },
      allGroups: [
        g('g9', 'Chapter', true, 'other'),
        g('g1', 'Colony', true),
        g('g2', 'SNHC', false),
      ],
    })
    expect(names.context).toBe('Beta Nu Colony of Sigma Nu')
  })
})

describe('groupRowName', () => {
  it('names the primary group after its organization', () => {
    expect(
      groupRowName({ name: 'Chapter', is_primary: true, organizations: { name: 'Epsilon Theta' } })
    ).toBe('Epsilon Theta Chapter')
  })
  it('leaves other groups, and rows without a readable organization, alone', () => {
    expect(
      groupRowName({ name: 'SNHC', is_primary: false, organizations: { name: 'Epsilon Theta' } })
    ).toBe('SNHC')
    expect(groupRowName({ name: 'Chapter', is_primary: true, organizations: null })).toBe('Chapter')
    expect(groupRowName({ name: 'Chapter' })).toBe('Chapter')
  })
})

describe('public names', () => {
  const base = { orgName: 'Epsilon Theta', parentName: 'Sigma Nu Fraternity, Inc.' }
  it('uses the legal name for the primary group', () => {
    expect(
      publicGroupName({
        ...base,
        groupName: 'Chapter',
        isPrimary: true,
        legalName: 'MIT Chapter of Sigma Nu',
      })
    ).toBe('MIT Chapter of Sigma Nu')
  })
  it('falls back to the full designation without a legal name', () => {
    expect(
      publicGroupName({ ...base, groupName: 'Chapter', isPrimary: true, legalName: ' ' })
    ).toBe('Epsilon Theta Chapter of Sigma Nu')
  })
  it('leaves other groups alone', () => {
    expect(
      publicGroupName({
        ...base,
        groupName: 'SNHC',
        isPrimary: false,
        legalName: 'MIT Chapter of Sigma Nu',
      })
    ).toBe('SNHC')
  })
  it('groupRowName prefers the legal name', () => {
    expect(
      groupRowName({
        name: 'Chapter',
        is_primary: true,
        organizations: { name: 'Epsilon Theta', legal_name: 'MIT Chapter of Sigma Nu' },
      })
    ).toBe('MIT Chapter of Sigma Nu')
  })
})
