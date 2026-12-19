'use client'

import { Lock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { updateOverseerSettingsAction } from '@/actions/oversight.action'
import { allTimeZones, COMMON_TIME_ZONES } from '@/components/admin/tabs/time-zone-card'
import { zoneLongLabel } from '@/lib/utils/dates'
import { OVERSEER_SETTINGS } from '@/lib/utils/settings'

const INPUT =
  'w-44 px-2.5 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand'

type Props = {
  relationshipId: string
  /** The overseen group's name */
  groupName: string
  /** Stored values, flat: { 'terminology.house_label': 'Lodge' } */
  values: Record<string, string | number>
  locked: Record<string, boolean>
}

/**
 * Admin-only (18.6): the values this group sets for the group it oversees,
 * and which of them it locks. Unlocked = a default the other group may
 * change; locked = fixed. The action re-checks everything server-side.
 */
export function OverseerSettingsForm({ relationshipId, groupName, values, locked }: Props) {
  const router = useRouter()
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(OVERSEER_SETTINGS.map((d) => [d.key, String(values[d.key] ?? '')]))
  )
  const [locks, setLocks] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(OVERSEER_SETTINGS.map((d) => [d.key, locked[d.key] === true]))
  )
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const otherZones = useMemo(() => allTimeZones().filter((z) => !COMMON_TIME_ZONES.includes(z)), [])

  function setValue(key: string, value: string) {
    setMessage(null)
    setDraft((d) => ({ ...d, [key]: value }))
    // A lock needs a value behind it
    if (value.trim() === '') setLocks((l) => ({ ...l, [key]: false }))
  }

  function save() {
    setMessage(null)
    const terminology: Record<string, string> = {}
    const governance: Record<string, number> = {}
    const general: Record<string, string> = {}
    const lockedOut: Record<string, boolean> = {}
    for (const def of OVERSEER_SETTINGS) {
      const raw = (draft[def.key] ?? '').trim()
      if (raw === '') continue
      const [section, sub] = def.key.split('.')
      if (section === 'governance') {
        const n = Number(raw)
        if (Number.isNaN(n) || n < 0 || n > 1) {
          setMessage({
            ok: false,
            text: `${def.label} is a fraction between 0 and 1 (0.667 = two thirds)`,
          })
          return
        }
        governance[sub] = n
      } else if (section === 'terminology') terminology[sub] = raw
      else general[sub] = raw
      if (locks[def.key]) lockedOut[def.key] = true
    }
    startTransition(async () => {
      const result = await updateOverseerSettingsAction({
        relationship_id: relationshipId,
        settings: { terminology, governance, general, locked: lockedOut },
      })
      setMessage(
        result.success
          ? { ok: true, text: 'Saved' }
          : { ok: false, text: result.error ?? 'Could not save' }
      )
      if (result.success) router.refresh()
    })
  }

  return (
    <section className="space-y-4 max-w-2xl">
      <p className="text-sm text-muted-foreground">
        Give {groupName} a value to start from, or lock it so {groupName} cannot change it. Leave a
        setting blank to stay out of it. A setting locked by the national organization still wins.
      </p>
      <div className="rounded-lg border border-border divide-y divide-border">
        {OVERSEER_SETTINGS.map((def) => {
          const value = draft[def.key] ?? ''
          const isBlank = value.trim() === ''
          const id = `overseer-${def.key}`
          return (
            <div key={def.key} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <label htmlFor={id} className="text-sm font-medium">
                {def.label}
              </label>
              <div className="flex items-center gap-3">
                {def.key === 'general.time_zone' ? (
                  <select
                    id={id}
                    value={value}
                    disabled={isPending}
                    onChange={(e) => setValue(def.key, e.target.value)}
                    className={INPUT}
                  >
                    <option value="">Not set</option>
                    <optgroup label="United States">
                      {COMMON_TIME_ZONES.map((z) => (
                        <option key={z} value={z}>
                          {zoneLongLabel(z)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Everywhere else">
                      {otherZones.map((z) => (
                        <option key={z} value={z}>
                          {z.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                ) : (
                  <input
                    id={id}
                    type={def.key.startsWith('governance.') ? 'number' : 'text'}
                    {...(def.key.startsWith('governance.') ? { step: 0.01, min: 0, max: 1 } : {})}
                    value={value}
                    disabled={isPending}
                    placeholder="Not set"
                    onChange={(e) => setValue(def.key, e.target.value)}
                    className={INPUT}
                  />
                )}
                <label
                  className={`flex items-center gap-1.5 text-xs ${
                    isBlank ? 'text-muted-foreground/50' : 'text-muted-foreground'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!isBlank && locks[def.key] === true}
                    disabled={isBlank || isPending}
                    onChange={(e) => {
                      setMessage(null)
                      setLocks((l) => ({ ...l, [def.key]: e.target.checked }))
                    }}
                  />
                  <Lock size={11} /> Lock
                </label>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className="px-3 py-1.5 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? 'Saving…' : 'Save'}
        </button>
        {message && (
          <span className={`text-xs ${message.ok ? 'text-green-600' : 'text-destructive'}`}>
            {message.text}
          </span>
        )}
      </div>
    </section>
  )
}
