'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { useOrg } from '@/lib/context/org-context'
import { DEFAULT_HANDOVER_DAYS, handoverDays, MAX_HANDOVER_DAYS } from '@/lib/utils/settings'

const KEY = 'general.handover_days'

const INPUT =
  'w-24 px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

/**
 * How long an outgoing officer keeps their position's access after term
 * rollover, so they can help the incoming officer. Each group decides this for
 * itself.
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

  // A group-level setting: never inherited or locked from above
  const isSet = resolved?.source === 'group'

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
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-foreground">
            Days of overlap
            <input
              type="number"
              min={0}
              max={MAX_HANDOVER_DAYS}
              step={1}
              value={draft}
              disabled={isPending}
              onChange={(e) => setDraft(e.target.value)}
              className={INPUT}
            />
          </label>
          <button
            type="button"
            disabled={isPending || !valid || (isSet && value === saved)}
            onClick={() => run({ set: { [KEY]: value } }, 'Saved')}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
          >
            Save
          </button>
          {isSet && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run({ clear: [KEY] }, 'Back to the standard setting')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
            >
              Use the standard setting
            </button>
          )}
        </div>
        <p className="text-[13px] text-muted-foreground">
          {isSet ? 'Set here.' : `Standard setting (${DEFAULT_HANDOVER_DAYS} days).`}
          {!valid && ` Enter a whole number from 0 to ${MAX_HANDOVER_DAYS}.`}
        </p>
        {message && (
          <p
            className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
