'use client'

import { Lock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { updateOverseerSettingsAction } from '@/actions/oversight.action'
import { allTimeZones, COMMON_TIME_ZONES } from '@/components/admin/tabs/time-zone-card'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import { zoneLongLabel } from '@/lib/utils/dates'
import { OVERSEER_SETTINGS } from '@/lib/utils/settings'

const INPUT =
  'w-52 rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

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
          : { ok: false, text: result.error ?? 'Could not save. Please try again.' }
      )
      if (result.success) router.refresh()
    })
  }

  return (
    <section className="max-w-3xl rounded-2xl border border-border bg-card">
      <div className="p-5">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Settings and locks</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Give {groupName} a value to start from, or lock it so {groupName} cannot change it. Leave
          a setting empty to stay out of it. A setting locked by the national organization still
          wins.
        </p>
      </div>
      <div className="divide-y divide-border border-t border-border">
        {OVERSEER_SETTINGS.map((def) => {
          const value = draft[def.key] ?? ''
          const isBlank = value.trim() === ''
          const id = `overseer-${def.key}`
          return (
            <div
              key={def.key}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
            >
              <label htmlFor={id} className="text-sm font-medium text-foreground">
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
                  className={`flex w-[88px] items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                    isBlank
                      ? 'border-border text-muted-foreground/50'
                      : locks[def.key]
                        ? 'cursor-pointer border-brand bg-brand/10 text-brand'
                        : 'cursor-pointer border-border text-muted-foreground hover:bg-accent'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!isBlank && locks[def.key] === true}
                    disabled={isBlank || isPending}
                    className="sr-only"
                    onChange={(e) => {
                      setMessage(null)
                      setLocks((l) => ({ ...l, [def.key]: e.target.checked }))
                    }}
                  />
                  <Lock size={11} aria-hidden="true" />
                  {!isBlank && locks[def.key] ? 'Locked' : 'Lock'}
                </label>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-3 border-t border-border bg-muted/40 px-5 py-4">
        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
        >
          {isPending ? 'Saving…' : 'Save'}
        </button>
        {message && (
          <span
            role={message.ok ? 'status' : 'alert'}
            className={`text-sm font-medium ${message.ok ? 'text-success' : 'text-destructive'}`}
          >
            {message.text}
          </span>
        )}
      </div>
    </section>
  )
}
