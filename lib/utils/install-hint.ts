/**
 * Home-screen install (Phase 27.2): which instructions a device needs.
 * Pure — the browser facts are passed in.
 */

export type InstallPlatform =
  /** iPhone or iPad: no install button exists; Share → Add to Home Screen */
  | 'ios'
  /** Android: the browser offers its own install prompt, or the menu does */
  | 'android'
  /** a computer, or a phone we cannot tell apart */
  | 'other'

export function installPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = userAgent.toLowerCase()
  if (/iphone|ipad|ipod/.test(ua)) return 'ios'
  // iPadOS says it is a Mac; a Mac with a touch screen is an iPad
  if (ua.includes('macintosh') && maxTouchPoints > 1) return 'ios'
  if (ua.includes('android')) return 'android'
  return 'other'
}

/** The steps to show, in order. */
export function installSteps(platform: InstallPlatform): string[] {
  if (platform === 'ios') {
    return [
      'Open this site in Safari.',
      'Tap the Share button (the square with an arrow).',
      'Choose “Add to Home Screen”, then “Add”.',
    ]
  }
  if (platform === 'android') {
    return [
      'Open the browser menu (the three dots).',
      'Choose “Install app” or “Add to Home screen”.',
    ]
  }
  return [
    'On a phone, open this site in its browser.',
    'iPhone: Share, then “Add to Home Screen”. Android: menu, then “Install app”.',
  ]
}

/** How long a dismissed hint on Home stays away. */
export const HINT_SNOOZE_DAYS = 60

/** Should Home show the hint? Only on a phone, not once installed, not soon after "Not now". */
export function showHomeHint(input: {
  platform: InstallPlatform
  installed: boolean
  /** ms since epoch when the person last dismissed it, or null */
  dismissedAt: number | null
  now: number
}): boolean {
  if (input.installed || input.platform === 'other') return false
  if (input.dismissedAt === null) return true
  return input.now - input.dismissedAt > HINT_SNOOZE_DAYS * 24 * 60 * 60 * 1000
}
