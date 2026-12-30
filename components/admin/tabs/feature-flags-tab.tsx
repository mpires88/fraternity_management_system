'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateOrgDetails } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_PRIMARY,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import { leftOutByPlan } from '@/lib/utils/plan-features'

export function FeatureFlagsTab({ settings }: { settings: AdminSettingsData }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [features, setFeatures] = useState<Record<string, boolean>>(settings.org.features)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  function toggle(key: string) {
    setFeatures((f) => ({ ...f, [key]: !f[key] }))
    setSaved(false)
  }

  function handleSave() {
    setSaved(false)
    setError('')
    startTransition(async () => {
      const result = await updateOrgDetails({
        name: settings.org.name,
        features,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Features</CardTitle>
        <CardDescription>
          Turn parts of the app on or off for this group. Each group has its own set. What is on
          shows in the side menu; what is off shows there with a lock.
          {settings.planFeatures &&
            ' Parts that are not in this group’s plan cannot be turned on; see Subscription.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <div role="alert" className={`${S_ERROR} mb-3`}>
            {error}
          </div>
        )}
        <ul className="divide-y divide-border">
          {FEATURE_CATALOG.map((f) => {
            const leftOut = leftOutByPlan(f.key, settings.planFeatures)
            const on = !!features[f.key] && !leftOut
            return (
              <li key={f.key} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{f.label}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {leftOut ? 'Not part of this group’s plan.' : f.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={f.label}
                  onClick={() => toggle(f.key)}
                  disabled={leftOut}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'bg-brand' : 'bg-muted-foreground/30'}`}
                >
                  <span
                    className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-5' : ''}`}
                  />
                </button>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center gap-3 pt-4">
          <button type="button" onClick={handleSave} disabled={isPending} className={S_PRIMARY}>
            {isPending ? 'Saving…' : 'Save'}
          </button>
          {saved && (
            <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              Saved
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
