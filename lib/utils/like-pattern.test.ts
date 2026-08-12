import { describe, expect, it } from 'vitest'
import { escapeLikePattern } from './like-pattern'

describe('escapeLikePattern', () => {
  it('escapes underscore (single-char wildcard)', () => {
    expect(escapeLikePattern('j_smith@school.edu')).toBe('j\\_smith@school.edu')
  })

  it('escapes percent (multi-char wildcard)', () => {
    expect(escapeLikePattern('100%@x.edu')).toBe('100\\%@x.edu')
  })

  it('escapes backslash itself', () => {
    expect(escapeLikePattern('a\\b')).toBe('a\\\\b')
  })

  it('leaves plain emails untouched', () => {
    expect(escapeLikePattern('person+tag@school.edu')).toBe('person+tag@school.edu')
  })
})
