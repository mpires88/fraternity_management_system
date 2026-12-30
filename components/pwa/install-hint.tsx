'use client'

import { Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { useInstall } from '@/components/pwa/use-install'
import { installSteps, showHomeHint } from '@/lib/utils/install-hint'

const DISMISSED_KEY = 'install-hint-dismissed-at'

/**
 * Home, phones only: a card suggesting the home-screen install. Gone once
 * installed, and stays away for a while after "Not now".
 */
export function InstallHint({ productName }: { productName: string }) {
  const { ready, platform, installed, canPrompt, install } = useInstall()
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const [read, setRead] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const raw = window.localStorage.getItem(DISMISSED_KEY)
    setDismissedAt(raw ? Number(raw) : null)
    setRead(true)
  }, [])

  if (!ready || !read) return null
  if (!showHomeHint({ platform, installed, dismissedAt, now: Date.now() })) return null

  function dismiss() {
    const now = Date.now()
    window.localStorage.setItem(DISMISSED_KEY, String(now))
    setDismissedAt(now)
  }

  return (
    <section
      aria-label="Add to your home screen"
      className="mb-6 rounded-2xl border border-brand/25 bg-brand/5 p-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <Smartphone size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-foreground">
            Add {productName} to your home screen
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            It opens like an app, with its own icon and no browser bar.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Not now"
          className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-[13.5px] text-foreground">
          {installSteps(platform).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {canPrompt ? (
          <button type="button" onClick={install} className={`${PILL} ${PILL_BRAND}`}>
            Add to home screen
          </button>
        ) : (
          !open && (
            <button type="button" onClick={() => setOpen(true)} className={`${PILL} ${PILL_BRAND}`}>
              Show me how
            </button>
          )
        )}
        <button type="button" onClick={dismiss} className={`${PILL} ${PILL_QUIET}`}>
          Not now
        </button>
      </div>
    </section>
  )
}
