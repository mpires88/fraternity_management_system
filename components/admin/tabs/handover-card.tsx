'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useOrg } from '@/lib/context/org-context'
import { describeSettingsTier, handoverDays, MAX_HANDOVER_DAYS } from '@/lib/utils/settings'

const KEY = 'general.handover_days'

const INPUT =
  'w-24 px-2.5 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand'

/**
 * How long an outgoing officer keeps their position's access after term
 * rollover, so they can help the incoming officer.
 */
export function HandoverCard() {
  const { effectiveSettings } = useOrg()
  const router = useRouter()
  const resolved = effectiveSettings[KEY]
  const saved = handoverDays(effectiveSettings)
  const [draft, setDraft] = useState(String(saved))
  // Follow the saved value when it changes under us ("Use default", a lock)
  const [seen, setSeen] = useState(saved)
  if (seen !== saved) {
    setSeen(saved)
    setDraft(String(saved))
  }
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const locked = resolved?.locked ?? false
  const source =
    resolved?.source === 'group'
      ? 'Set here'
      : resolved && resolved.source !== 'none'
        ? `Inherited from ${describeSettingsTier(resolved.source)}`
        : 'Platform default'

  const value = Number(draft)
  const valid =
    draft.trim() !== '' && Number.isInteger(value) && value >= 0 && value <= MAX_HANDOVER_DAYS

  function run(write: { set?: Record<string, number>; clear?: string[] }, ok: string) {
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Officer handover</CardTitle>
        <CardDescription>
          When officers turn over, the outgoing officer keeps their position's access for this many
          days so they can help the new one. It applies the next time the rollover runs; 0 ends
          access the same day.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted-foreground flex flex-col gap-1">
            Days of overlap
            <input
              type="number"
              min={0}
              max={MAX_HANDOVER_DAYS}
              step={1}
              value={draft}
              disabled={locked || isPending}
              onChange={(e) => setDraft(e.target.value)}
              className={INPUT}
            />
          </label>
          <button
            type="button"
            disabled={locked || isPending || !valid || value === saved}
            onClick={() => run({ set: { [KEY]: value } }, 'Saved')}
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
          {locked ? `Locked by ${describeSettingsTier(resolved!.source)}.` : `${source}.`}
          {!valid && ` Enter a whole number from 0 to ${MAX_HANDOVER_DAYS}.`}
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
