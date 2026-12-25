import { describe, expect, it } from 'vitest'
import { describeDevice, isHandheld, lastUsedText } from './devices'

const CHROME_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const EDGE_WIN = `${CHROME_WIN} Edg/131.0.0.0`
const SAFARI_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const SAFARI_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const CHROME_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const FIREFOX_LINUX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'

describe('describeDevice', () => {
  it('names the browser and the system', () => {
    expect(describeDevice(CHROME_WIN)).toBe('Chrome on Windows')
    expect(describeDevice(SAFARI_MAC)).toBe('Safari on Mac')
    expect(describeDevice(FIREFOX_LINUX)).toBe('Firefox on Linux')
  })
  it('is not fooled by browsers that also say Chrome or Safari', () => {
    expect(describeDevice(EDGE_WIN)).toBe('Edge on Windows')
    expect(describeDevice(CHROME_ANDROID)).toBe('Chrome on Android')
  })
  it('puts an iPhone before the Mac it mentions', () => {
    expect(describeDevice(SAFARI_IPHONE)).toBe('Safari on iPhone')
  })
  it('says so when it cannot tell', () => {
    expect(describeDevice(null)).toBe('Unknown device')
    expect(describeDevice('  ')).toBe('Unknown device')
    expect(describeDevice('curl/8.5.0')).toBe('Unknown device')
  })
})

describe('isHandheld', () => {
  it('tells phones from computers', () => {
    expect(isHandheld(SAFARI_IPHONE)).toBe(true)
    expect(isHandheld(CHROME_ANDROID)).toBe(true)
    expect(isHandheld(CHROME_WIN)).toBe(false)
    expect(isHandheld(null)).toBe(false)
  })
})

describe('lastUsedText', () => {
  const now = new Date('2026-12-24T12:00:00Z')
  it('speaks in plain time', () => {
    expect(lastUsedText('2026-12-24T11:58:00Z', now)).toBe('Just now')
    expect(lastUsedText('2026-12-24T11:30:00Z', now)).toBe('30 minutes ago')
    expect(lastUsedText('2026-12-24T11:00:00Z', now)).toBe('1 hour ago')
    expect(lastUsedText('2026-12-24T07:00:00Z', now)).toBe('5 hours ago')
    expect(lastUsedText('2026-12-23T10:00:00Z', now)).toBe('Yesterday')
    expect(lastUsedText('2026-12-19T12:00:00Z', now)).toBe('5 days ago')
  })
  it('gives nothing for a bad date', () => {
    expect(lastUsedText('nope', now)).toBe('')
  })
})
