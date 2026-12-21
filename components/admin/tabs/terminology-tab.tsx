'use client'

import { Lock, RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ICON,
  S_INPUT,
  S_PRIMARY,
  SettingsSelect,
} from '@/components/admin/settings-card'
import type { EffectiveSettings } from '@/lib/utils/settings'
import { describeSettingsTier, SETTINGS_REGISTRY } from '@/lib/utils/settings'

type Props = {
  effectiveSettings: EffectiveSettings
  nationalName: string | null
  /** The group that oversees this one, when it has one (18.6) */
  overseerName: string | null
}

const SECTIONS = {
  terminology: {
    title: 'Wording',
    description:
      'The words this group uses. Each one comes from the national organization or the group overseeing yours unless you set your own here. Ones with a lock cannot be changed.',
  },
  governance: {
    title: 'Voting rules',
    description:
      'The share of votes needed to pass things. Each one comes from the national organization or the group overseeing yours unless you set your own here. Ones with a lock cannot be changed.',
  },
} as const

/** Shares people actually use, said the way they say them. */
const SHARES: { value: number; label: string }[] = [
  { value: 0.5, label: 'Half (50%)' },
  { value: 0.6, label: '60%' },
  { value: 0.667, label: 'Two thirds (67%)' },
  { value: 0.75, label: 'Three quarters (75%)' },
  { value: 0.8, label: '80%' },
  { value: 0.9, label: '90%' },
  { value: 1, label: 'Everyone (100%)' },
]

/** The listed share a stored number means (2/3 is stored several ways). */
const shareFor = (n: number) => SHARES.find((s) => Math.abs(s.value - n) < 0.005)

/** A stored share in plain words, e.g. 0.8 -> "80%". */
function shareLabel(value: unknown): string {
  if (typeof value !== 'number') return 'Not set'
  return shareFor(value)?.label ?? `${Math.round(value * 1000) / 10}%`
}

/**
 * "Inherited from [national] / overridden here" affordances (16.5). The
 * disabled state on locked rows is presentation only — the write action
 * re-resolves and rejects locked keys server-side.
 *
 * One Save for the card: typed fields and dropdowns are saved together.
 */
export function TerminologyTab({
  effectiveSettings,
  nationalName,
  overseerName,
  section,
}: Props & { section: keyof typeof SECTIONS }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const isShares = section === 'governance'
  const defs = SETTINGS_REGISTRY.filter((def) => def.key.startsWith(`${section}.`))

  function sourceLabel(source: string) {
    if (source === 'group') return 'Set here'
    if (source === 'national') return `From ${nationalName ?? 'the national organization'}`
    if (source === 'overseer') return `Set by ${overseerName ?? 'the overseeing group'}`
    if (source === 'platform') return 'Standard setting'
    return 'Not set'
  }

  /** What is in force now, as the field shows it. */
  function current(key: string): string {
    const value = effectiveSettings[key]?.value
    if (isShares) return typeof value === 'number' ? String(shareFor(value)?.value ?? value) : ''
    return typeof value === 'string' ? value : ''
  }

  // Only what the admin actually changed is written.
  const changes: Record<string, string | number> = {}
  for (const def of defs) {
    const draft = drafts[def.key]?.trim()
    if (!draft || draft === current(def.key)) continue
    changes[def.key] = isShares ? Number(draft) : draft
  }
  const dirty = Object.keys(changes).length > 0

  function run(write: { set?: Record<string, string | number>; clear?: string[] }, ok: string) {
    setMessage(null)
    startTransition(async () => {
      const result = await updateGroupSettings(write)
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save. Please try again.' })
        return
      }
      setDrafts((d) => {
        const rest = { ...d }
        for (const key of [...Object.keys(write.set ?? {}), ...(write.clear ?? [])]) {
          delete rest[key]
        }
        return rest
      })
      setMessage({ ok: true, text: ok })
      router.refresh()
    })
  }

  const edit = (key: string, value: string) => {
    setDrafts((d) => ({ ...d, [key]: value }))
    setMessage(null)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{SECTIONS[section].title}</CardTitle>
        <CardDescription>{SECTIONS[section].description}</CardDescription>
      </CardHeader>
      <CardContent>
        {defs.map((def) => {
          const resolved = effectiveSettings[def.key]
          if (!resolved) return null
          const now = current(def.key)
          const value = drafts[def.key] ?? now
          const effective = isShares
            ? shareLabel(resolved.value)
            : resolved.value === undefined
              ? '—'
              : String(resolved.value)
          return (
            <div
              key={def.key}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{def.label}</p>
                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  {resolved.locked && <Lock size={11} className="shrink-0" />}
                  {resolved.locked
                    ? `Locked by ${describeSettingsTier(resolved.source, { national: nationalName, overseer: overseerName })}`
                    : sourceLabel(resolved.source)}
                </p>
              </div>
              {resolved.locked ? (
                <span className="shrink-0 text-sm font-medium text-foreground">{effective}</span>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  {isShares ? (
                    <SettingsSelect
                      value={value}
                      disabled={isPending}
                      onChange={(e) => edit(def.key, e.target.value)}
                      aria-label={def.label}
                      className="w-52"
                    >
                      {now === '' && <option value="">Not set</option>}
                      {now !== '' && !SHARES.some((s) => String(s.value) === now) && (
                        <option value={now}>{effective}</option>
                      )}
                      {SHARES.map((s) => (
                        <option key={s.value} value={String(s.value)}>
                          {s.label}
                        </option>
                      ))}
                    </SettingsSelect>
                  ) : (
                    <input
                      type="text"
                      value={value}
                      disabled={isPending}
                      onChange={(e) => edit(def.key, e.target.value)}
                      aria-label={def.label}
                      className={`${S_INPUT} w-52 px-3 py-2`}
                    />
                  )}
                  {/* Keeps the fields lined up when only some rows can go back */}
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center">
                    {resolved.source === 'group' && (
                      <button
                        type="button"
                        onClick={() => run({ clear: [def.key] }, 'Back to the inherited value')}
                        disabled={isPending}
                        title="Go back to the inherited value"
                        aria-label={`Go back to the inherited value for ${def.label}`}
                        className={`${S_ICON} disabled:opacity-50`}
                      >
                        <RotateCcw size={15} />
                      </button>
                    )}
                  </span>
                </div>
              )}
            </div>
          )
        })}
        <div className="flex flex-wrap items-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => run({ set: changes }, 'Saved')}
            disabled={isPending || !dirty}
            className={S_PRIMARY}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
          {message && (
            <p
              role={message.ok ? 'status' : 'alert'}
              className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
            >
              {message.text}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
