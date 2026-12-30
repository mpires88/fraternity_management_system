import { describe, expect, it } from 'vitest'
import {
  chapterCodeFrom,
  codeMatches,
  nationalCodeProblem,
  schoolCodeProblem,
  suggestSchoolCode,
  tidyCode,
} from './org-codes'

describe('address codes', () => {
  it('tidies what is typed', () => {
    expect(tidyCode(' SNU ')).toBe('snu')
    expect(tidyCode('U.C.L.A.')).toBe('ucla')
  })

  it('wants exactly three letters for a national', () => {
    expect(nationalCodeProblem('snu')).toBeNull()
    for (const bad of ['sn', 'snuu', 'sn1', 'SNU']) expect(nationalCodeProblem(bad)).not.toBeNull()
  })

  it('wants two to six letters or digits for a school', () => {
    for (const ok of ['gt', 'mit', 'ucla', 'purdue', 'cal2'])
      expect(schoolCodeProblem(ok)).toBeNull()
    for (const bad of ['m', 'purdues', '1mit', 'm-it'])
      expect(schoolCodeProblem(bad)).not.toBeNull()
  })

  it('guesses a school code only when the abbreviation fits', () => {
    expect(suggestSchoolCode('MIT')).toBe('mit')
    expect(suggestSchoolCode('Georgia Institute')).toBeNull()
    expect(suggestSchoolCode(null)).toBeNull()
  })

  it('builds a chapter code from both parts', () => {
    expect(chapterCodeFrom('snu', 'mit')).toBe('snu-mit')
    expect(chapterCodeFrom('snu', null)).toBeNull()
  })

  it('accepts a numbered code as matching', () => {
    expect(codeMatches('snu-mit', 'snu-mit')).toBe(true)
    expect(codeMatches('snu-mit-2', 'snu-mit')).toBe(true)
    expect(codeMatches('sn-mit', 'snu-mit')).toBe(false)
    expect(codeMatches('anything', null)).toBe(true)
  })
})
