'use client'

import { useEffect } from 'react'

/**
 * Registers /sw.js (the offline page and phone notifications). Not in
 * development, where a service worker gets in the way of reloads.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // best effort: the site works the same without it
    })
  }, [])
  return null
}
