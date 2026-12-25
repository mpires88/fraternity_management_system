'use client'

import { useCallback, useEffect, useState } from 'react'
import { type InstallPlatform, installPlatform } from '@/lib/utils/install-hint'

/** The browser's own install prompt (Android and desktop Chrome); not in the standard types. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * What this device can do about a home-screen install. `ready` is false
 * until the browser has been looked at, so nothing flashes on first paint.
 */
export function useInstall() {
  const [ready, setReady] = useState(false)
  const [platform, setPlatform] = useState<InstallPlatform>('other')
  const [installed, setInstalled] = useState(false)
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    setPlatform(installPlatform(navigator.userAgent, navigator.maxTouchPoints))
    setInstalled(
      window.matchMedia('(display-mode: standalone)').matches ||
        // iOS Safari's own flag
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    )
    setReady(true)
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPromptEvent(e as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  /** Opens the browser's install prompt where there is one. */
  const install = useCallback(async () => {
    if (!promptEvent) return
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setPromptEvent(null)
  }, [promptEvent])

  return { ready, platform, installed, canPrompt: promptEvent !== null, install }
}
