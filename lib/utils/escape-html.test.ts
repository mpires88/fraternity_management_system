import { describe, expect, it } from 'vitest'
import { escapeHtml } from './escape-html'

describe('escapeHtml', () => {
  it('neutralises markup', () => {
    expect(escapeHtml('<img src=x onerror="a(1)">')).toBe(
      '&lt;img src=x onerror=&quot;a(1)&quot;&gt;'
    )
  })

  it('escapes ampersands first so entities are not double-decoded', () => {
    expect(escapeHtml("Tom & Jerry's &lt;")).toBe('Tom &amp; Jerry&#39;s &amp;lt;')
  })
})
