'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useSyncExternalStore, useTransition } from 'react'
import { updateProfile } from '@/actions/profile/update-profile.action'
import { allTimeZones, COMMON_TIME_ZONES } from '@/components/admin/tabs/time-zone-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useOrg, useViewerTimeZone } from '@/lib/context/org-context'
import { deviceTimeZone, formatInZone, zoneLongLabel } from '@/lib/utils/dates'

const INPUT =
  'px-2.5 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand'

const DEVICE = ''
const subscribeNever = () => () => {}

/**
 * The person's own time zone (Phase 19.3). Blank = follow the device, which is
 * right for almost everyone; a fixed zone is for people whose device is wrong
 * or who want emails and reminders in a zone other than the chapter's.
 */
export function PersonalTimeZoneCard() {
  const { person, chapterTimeZone } = useOrg()
  const viewerZone = useViewerTimeZone()
  const router = useRouter()
  const saved = person.time_zone ?? DEVICE
  const [draft, setDraft] = useState(saved)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const others = useMemo(() => allTimeZones().filter((z) => !COMMON_TIME_ZONES.includes(z)), [])
  // The device zone is only known in the browser; null while server-rendering
  const device = useSyncExternalStore(subscribeNever, deviceTimeZone, () => null)

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await updateProfile({ time_zone: draft === DEVICE ? null : draft })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  const label = (z: string) => `${zoneLongLabel(z)} — ${z.replace(/_/g, ' ')}`

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time zone</CardTitle>
        <CardDescription>
          Deadlines and event times are set in chapter time ({zoneLongLabel(chapterTimeZone)}). You
          see them in your own time zone, with chapter time alongside when the two differ.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted-foreground flex flex-col gap-1">
            Show times in
            <select
              value={draft}
              disabled={isPending}
              onChange={(e) => setDraft(e.target.value)}
              className={INPUT}
            >
              <option value={DEVICE}>
                This device's time zone{device ? ` (${zoneLongLabel(device)})` : ''}
              </option>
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
            disabled={isPending || draft === saved}
            onClick={save}
            className="px-3 py-1.5 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            Save
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {device &&
            `It is now ${formatInZone(new Date().toISOString(), viewerZone, { hour: 'numeric', minute: '2-digit' })} for you. `}
          {saved === DEVICE
            ? 'Emails and reminders use chapter time until you pick a zone.'
            : 'Emails and reminders use this zone too.'}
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
