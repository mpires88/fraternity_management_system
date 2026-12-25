'use client'

import { removePushSubscription, savePushSubscription } from '@/actions/push.action'

/** Can this browser do push at all? */
export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** The site's public push key, as the bytes the browser wants. */
function keyBytes(base64Url: string): Uint8Array {
  const base64 = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

const toBase64Url = (buffer: ArrayBuffer | null) =>
  buffer
    ? btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    : ''

/** This device's subscription, if it has one. Never throws. */
export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    return (await registration?.pushManager.getSubscription()) ?? null
  } catch {
    return null
  }
}

/**
 * "Notify me on this device": asks the browser for permission, subscribes,
 * and tells the server. Returns an error to show, or null when it worked.
 */
export async function turnPushOn(vapidPublicKey: string): Promise<string | null> {
  if (!pushSupported()) return 'This browser cannot show notifications.'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return permission === 'denied'
      ? 'Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.'
      : null
  }
  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(vapidPublicKey) as BufferSource,
    }))
  const result = await savePushSubscription({
    endpoint: subscription.endpoint,
    p256dh: toBase64Url(subscription.getKey('p256dh')),
    auth: toBase64Url(subscription.getKey('auth')),
    user_agent: navigator.userAgent.slice(0, 400),
  })
  if (!result.success) {
    await subscription.unsubscribe().catch(() => {})
    return result.error ?? 'Could not turn notifications on. Please try again.'
  }
  return null
}

/** Turns it off here: the server forgets the device, then the browser unsubscribes. */
export async function turnPushOff(): Promise<string | null> {
  const subscription = await currentPushSubscription()
  if (!subscription) return null
  const result = await removePushSubscription({ endpoint: subscription.endpoint })
  if (!result.success) return result.error ?? 'Could not turn notifications off. Please try again.'
  await subscription.unsubscribe().catch(() => {})
  return null
}

/**
 * On sign-out: the next person to use this browser must not get the last
 * person's notifications. Best effort and quick; never blocks signing out.
 */
export async function forgetPushOnThisDevice(): Promise<void> {
  try {
    await Promise.race([turnPushOff(), new Promise((resolve) => setTimeout(resolve, 2500))])
  } catch {
    // signing out matters more
  }
}
