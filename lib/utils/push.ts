/**
 * Phone notifications (Phase 27.3): what the server needs before it can
 * send, which addresses it is willing to send to, and what a notification
 * says. Pure: no sending happens here.
 */

/** What the server needs before it can send anything. */
export type PushService = {
  /** both halves of the site's push key pair are set */
  hasKeys: boolean
  /** the site knows its own address, which push services ask the sender for */
  hasSiteUrl: boolean
}

export function pushServiceFrom(env: Record<string, string | undefined>): PushService {
  return {
    hasKeys: Boolean(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim()),
    hasSiteUrl: /^https:\/\//.test(env.NEXT_PUBLIC_APP_URL?.trim() ?? ''),
  }
}

/**
 * Whether phone notifications work now: the site switch is on and the
 * server can actually send. When false the app offers nothing and tries
 * nothing, so an unfinished setup never shows an error.
 */
export function canSendPush(enabled: boolean, service: PushService): boolean {
  return enabled && service.hasKeys && service.hasSiteUrl
}

/** Why the switch, even when on, sends nothing; null when it is ready. */
export function pushServiceGap(service: PushService): string | null {
  if (!service.hasKeys) {
    return 'The push keys (NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY) are not set yet.'
  }
  if (!service.hasSiteUrl) {
    return 'The site address (NEXT_PUBLIC_APP_URL) is not set to an https address yet.'
  }
  return null
}

/**
 * The push services the server will send to: Chrome and Android, Apple,
 * Firefox, and Edge on Windows. The address comes from the person's
 * browser, so without this list a made-up address would have the server
 * call anywhere on the internet.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^([a-z0-9-]+\.)?push\.apple\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)?notify\.windows\.com$/,
]

export function isPushEndpoint(endpoint: string): boolean {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  return PUSH_HOSTS.some((host) => host.test(url.hostname.toLowerCase()))
}

export type PushPayload = { title: string; body: string; url: string }

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text

/** What the phone shows. Kept short: push services cap the size of a message. */
export function pushPayload(n: {
  title: string
  body?: string | null
  href?: string | null
}): PushPayload {
  return {
    title: clip(n.title.trim(), 120),
    body: clip((n.body ?? '').trim(), 240),
    // only a path on this site; anything else opens the front page
    url: n.href?.startsWith('/') && !n.href.startsWith('//') ? n.href : '/',
  }
}

/** What the browser on this device can do, for the switch in My settings. */
export type PushDeviceState =
  /** this browser cannot do push at all */
  | 'unsupported'
  /** an iPhone or iPad in Safari: add the site to the home screen first */
  | 'needs_install'
  /** the person told the browser to block notifications from the site */
  | 'blocked'
  | 'off'
  | 'on'

export function pushDeviceState(input: {
  supported: boolean
  ios: boolean
  installed: boolean
  permission: 'default' | 'granted' | 'denied'
  subscribed: boolean
}): PushDeviceState {
  if (input.ios && !input.installed) return 'needs_install'
  if (!input.supported) return 'unsupported'
  if (input.permission === 'denied') return 'blocked'
  return input.subscribed && input.permission === 'granted' ? 'on' : 'off'
}
