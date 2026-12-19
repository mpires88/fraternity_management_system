'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useOrg } from '@/lib/context/org-context'
import { formatInZone, zoneLongLabel } from '@/lib/utils/dates'
import { describeSettingsTier } from '@/lib/utils/settings'

const KEY = 'general.time_zone'

/** US zones first — most chapters pick one of these. */
export const COMMON_TIME_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
]

export function allTimeZones(): string[] {
  const supported = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
  return supported ? supported('timeZone') : COMMON_TIME_ZONES
}

const INPUT =
  'px-2.5 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand'

/**
 * The chapter's time zone (Phase 19). Officers enter deadlines and event times
 * in it; each member sees them in their own zone with chapter time alongside.
 */
export function TimeZoneCard() {
  const { effectiveSettings, chapterTimeZone } = useOrg()
  const router = useRouter()
  const resolved = effectiveSettings[KEY]
  const [draft, setDraft] = useState(chapterTimeZone)
  // Follow the saved value when it changes under us ("Use default", or a
  // lock by the overseeing group) — the dropdown kept showing the cleared zone
  const [seenZone, setSeenZone] = useState(chapterTimeZone)
  if (seenZone !== chapterTimeZone) {
    setSeenZone(chapterTimeZone)
    setDraft(chapterTimeZone)
  }
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const others = useMemo(() => allTimeZones().filter((z) => !COMMON_TIME_ZONES.includes(z)), [])

  const locked = resolved?.locked ?? false
  const source =
    resolved?.source === 'group'
      ? 'Set here'
      : resolved && resolved.source !== 'none'
        ? `Inherited from ${describeSettingsTier(resolved.source)}`
        : 'Platform default'

  function run(write: { set?: Record<string, string>; clear?: string[] }, ok: string) {
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings(write)
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: ok })
      router.refresh()
    })
  }

  const label = (z: string) => `${zoneLongLabel(z)} — ${z.replace(/_/g, ' ')}`
  const now = new Date().toISOString()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time zone</CardTitle>
        <CardDescription>
          Deadlines and event times are entered in chapter time. A brother elsewhere sees them in
          their own time zone, with chapter time alongside — 7:00 PM Eastern shows as 4:00 PM in
          California.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted-foreground flex flex-col gap-1">
            Chapter time zone
            <select
              value={draft}
              disabled={locked || isPending}
              onChange={(e) => setDraft(e.target.value)}
              className={INPUT}
            >
              <optgroup label="United States">
                {COMMON_TIME_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {label(z)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Everywhere else">
                {others.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, ' ')}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <button
            type="button"
            disabled={locked || isPending || draft === chapterTimeZone}
            onClick={() => run({ set: { [KEY]: draft } }, 'Saved')}
            className="px-3 py-1.5 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            Save
          </button>
          {resolved?.source === 'group' && !locked && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run({ clear: [KEY] }, 'Reset to the default')}
              className="px-3 py-1.5 text-sm rounded-lg text-muted-foreground hover:bg-muted transition-colors"
            >
              Use default
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {locked ? `Locked by ${describeSettingsTier(resolved!.source)}. ` : `${source}. `}
          It is now {formatInZone(now, chapterTimeZone, { hour: 'numeric', minute: '2-digit' })}{' '}
          chapter time.
        </p>
        {message && (
          <p className={`text-xs ${message.ok ? 'text-green-600' : 'text-destructive'}`}>
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
