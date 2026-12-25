import { describe, expect, it } from 'vitest'
import { HINT_SNOOZE_DAYS, installPlatform, installSteps, showHomeHint } from './install-hint'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15'
const PIXEL =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36'

describe('installPlatform', () => {
  it('tells iPhone, iPad, Android and computers apart', () => {
    expect(installPlatform(IPHONE)).toBe('ios')
    expect(installPlatform(IPAD, 5)).toBe('ios')
    expect(installPlatform(IPAD, 0)).toBe('other')
    expect(installPlatform(PIXEL)).toBe('android')
  })
  it('gives iPhone the Share steps', () => {
    expect(installSteps('ios').join(' ')).toContain('Add to Home Screen')
    expect(installSteps('android').join(' ')).toContain('Install app')
  })
})

describe('showHomeHint', () => {
  const now = Date.UTC(2026, 11, 25)
  const day = 24 * 60 * 60 * 1000
  it('shows on a phone that has not installed or dismissed it', () => {
    expect(showHomeHint({ platform: 'ios', installed: false, dismissedAt: null, now })).toBe(true)
  })
  it('never shows on a computer or once installed', () => {
    expect(showHomeHint({ platform: 'other', installed: false, dismissedAt: null, now })).toBe(
      false
    )
    expect(showHomeHint({ platform: 'android', installed: true, dismissedAt: null, now })).toBe(
      false
    )
  })
  it('stays away after "Not now", then comes back', () => {
    const base = { platform: 'android' as const, installed: false, now }
    expect(showHomeHint({ ...base, dismissedAt: now - 5 * day })).toBe(false)
    expect(showHomeHint({ ...base, dismissedAt: now - (HINT_SNOOZE_DAYS + 1) * day })).toBe(true)
  })
})
