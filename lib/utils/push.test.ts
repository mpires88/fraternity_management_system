import { describe, expect, it } from 'vitest'
import {
  canSendPush,
  isPushEndpoint,
  pushDeviceState,
  pushPayload,
  pushServiceFrom,
  pushServiceGap,
} from './push'

describe('the site switch', () => {
  const ready = {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub',
    VAPID_PRIVATE_KEY: 'priv',
    NEXT_PUBLIC_APP_URL: 'https://chapterportal.app',
  }
  it('sends only when the switch is on and the server is set up', () => {
    expect(canSendPush(true, pushServiceFrom(ready))).toBe(true)
    expect(canSendPush(false, pushServiceFrom(ready))).toBe(false)
    expect(canSendPush(true, pushServiceFrom({}))).toBe(false)
    expect(canSendPush(true, pushServiceFrom({ ...ready, VAPID_PRIVATE_KEY: ' ' }))).toBe(false)
  })
  it('says what is missing', () => {
    expect(pushServiceGap(pushServiceFrom(ready))).toBeNull()
    expect(pushServiceGap(pushServiceFrom({}))).toContain('push keys')
    expect(
      pushServiceGap(pushServiceFrom({ ...ready, NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }))
    ).toContain('site address')
  })
})

describe('isPushEndpoint', () => {
  it('accepts the real push services', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true)
    expect(isPushEndpoint('https://web.push.apple.com/QGk')).toBe(true)
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true)
    expect(isPushEndpoint('https://db5p.notify.windows.com/w/?token=x')).toBe(true)
  })
  it('refuses anywhere else', () => {
    expect(isPushEndpoint('https://example.com/hook')).toBe(false)
    expect(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false)
    expect(isPushEndpoint('https://fcm.googleapis.com.evil.test/x')).toBe(false)
    expect(isPushEndpoint('https://evilpush.apple.com/x')).toBe(false)
    expect(isPushEndpoint('https://user@fcm.googleapis.com/x')).toBe(false)
    expect(isPushEndpoint('https://169.254.169.254/latest')).toBe(false)
    expect(isPushEndpoint('not a url')).toBe(false)
  })
})

describe('pushPayload', () => {
  it('keeps the text short and the link on this site', () => {
    const p = pushPayload({ title: 'x'.repeat(300), body: null, href: 'https://elsewhere.test/a' })
    expect(p.title).toHaveLength(120)
    expect(p.body).toBe('')
    expect(p.url).toBe('/')
    expect(pushPayload({ title: 'Award', href: '/sn-mit/chapter/members/awards' }).url).toBe(
      '/sn-mit/chapter/members/awards'
    )
    expect(pushPayload({ title: 'x', href: '//elsewhere.test' }).url).toBe('/')
  })
})

describe('pushDeviceState', () => {
  const base = {
    supported: true,
    ios: false,
    installed: false,
    permission: 'default' as const,
    subscribed: false,
  }
  it('walks through the cases', () => {
    expect(pushDeviceState(base)).toBe('off')
    expect(pushDeviceState({ ...base, permission: 'granted', subscribed: true })).toBe('on')
    expect(pushDeviceState({ ...base, permission: 'denied' })).toBe('blocked')
    expect(pushDeviceState({ ...base, supported: false })).toBe('unsupported')
    expect(pushDeviceState({ ...base, ios: true, supported: false })).toBe('needs_install')
    expect(pushDeviceState({ ...base, ios: true, installed: true })).toBe('off')
  })
})
