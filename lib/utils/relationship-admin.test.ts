import { describe, expect, it } from 'vitest'
import {
  describeRelationshipChange,
  relationshipChangeLabel,
  relationshipChanges,
  statusAfter,
  toRelationshipStatus,
} from './relationship-admin'

describe('relationship changes a platform admin may make', () => {
  it('an active relationship can be ended or removed', () => {
    expect(relationshipChanges('active')).toEqual(['end', 'remove'])
  })

  it('a dormant or ended one can be activated or removed', () => {
    expect(relationshipChanges('pending')).toEqual(['activate', 'remove'])
    expect(relationshipChanges('rejected')).toEqual(['activate', 'remove'])
  })

  it('maps changes to the stored status', () => {
    expect(statusAfter('activate')).toBe('active')
    expect(statusAfter('end')).toBe('rejected')
  })

  it('reads the stored status, treating a missing one as the column default', () => {
    expect(toRelationshipStatus('pending')).toBe('pending')
    expect(toRelationshipStatus('rejected')).toBe('rejected')
    expect(toRelationshipStatus('active')).toBe('active')
    expect(toRelationshipStatus(null)).toBe('active')
  })

  it('labels bringing back an ended relationship differently', () => {
    expect(relationshipChangeLabel('activate', 'pending')).toBe('Activate')
    expect(relationshipChangeLabel('activate', 'rejected')).toBe('Reactivate')
    expect(relationshipChangeLabel('end', 'active')).toBe('End')
  })

  it('says what each change does and names both groups', () => {
    const r = { parentName: 'SNHC', childName: 'Chapter', typeName: 'Oversees' }
    for (const change of ['activate', 'end', 'remove'] as const) {
      const text = describeRelationshipChange(change, r)
      expect(text).toContain('SNHC')
      expect(text).toContain('Chapter')
    }
    expect(describeRelationshipChange('remove', r)).toMatch(/cannot be recovered/)
    expect(describeRelationshipChange('end', r)).toMatch(/can be reactivated/)
  })
})
