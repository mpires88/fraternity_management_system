import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from './safe-redirect'

describe('safeRedirectPath', () => {
  it('keeps same-site paths', () => {
    expect(safeRedirectPath('/update-password')).toBe('/update-password')
    expect(safeRedirectPath('/a/b?x=1#h')).toBe('/a/b?x=1#h')
  })

  it('falls back for anything that could leave the site', () => {
    for (const bad of [
      '@evil.com',
      '.evil.com',
      '//evil.com',
      '/\\evil.com',
      'https://evil.com',
      'javascript:alert(1)',
      '',
      null,
      undefined,
    ]) {
      expect(safeRedirectPath(bad)).toBe('/')
    }
  })
})
