import { describe, expect, it } from 'vitest'
import { buildCsp } from './csp'

describe('buildCsp', () => {
  const csp = buildCsp('abc123')
  const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src')) ?? ''

  it('allows scripts by nonce', () => {
    expect(scriptSrc).toContain("'nonce-abc123'")
    expect(scriptSrc).toContain("'strict-dynamic'")
  })

  it('never allows inline or eval scripts', () => {
    expect(scriptSrc).not.toContain('unsafe-inline')
    expect(scriptSrc).not.toContain('unsafe-eval')
  })

  it('blocks framing and plugin content', () => {
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
  })
})
