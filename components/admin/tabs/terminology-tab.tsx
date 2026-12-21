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
} from '@/components/admin/settings-card'
import type { EffectiveSettings } from '@/lib/utils/settings'
import { describeSettingsTier, SETTINGS_REGISTRY } from '@/lib/utils/settings'

type Props = {
  effectiveSettings: EffectiveSettings
  nationalName: string | null
  /** The group that oversees this one, when it has one (18.6) */
  overseerName: string | null
}

/**
 * "Inherited from [national] / overridden here" affordances (16.5). The
 * disabled state on locked rows is presentation only — the write action
 * re-resolves and rejects locked keys server-side.
 */
const SECTIONS = {
  terminology: {
    title: 'Wording',
    description:
      'The words this group uses. Each one comes from the national organization or the group overseeing yours unless you set your own here. Ones with a lock cannot be changed.',
  },
  governance: {
    title: 'Voting rules',
    description:
      'The share of votes needed to pass things, as a number between 0 and 1 (0.667 is two thirds). Each one comes from the national organization or the group overseeing yours unless you set your own here. Ones with a lock cannot be changed.',
  },
} as const

export function TerminologyTab({
  effectiveSettings,
  nationalName,
  overseerName,
  section,
}: Props & { section: keyof typeof SECTIONS }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [savedKey, setSavedKey] = useState('')

  function sourceLabel(source: string) {
    if (source === 'group') return 'Set here'
    if (source === 'national') return `From ${nationalName ?? 'the national organization'}`
    if (source === 'overseer') return `Set by ${overseerName ?? 'the overseeing group'}`
    if (source === 'platform') return 'Standard setting'
    return 'Not set'
  }

  function run(write: { set?: Record<string, string | number>; clear?: string[] }, key: string) {
    setError('')
    setSavedKey('')
    startTransition(async () => {
      const result = await updateGroupSettings(write)
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      setDrafts((d) => {
        const { [key]: _dropped, ...rest } = d
        return rest
      })
      setSavedKey(key)
      router.refresh()
    })
  }

  function save(key: string, isNumeric: boolean) {
    const raw = (drafts[key] ?? '').trim()
    if (!raw) return
    if (isNumeric) {
      const n = Number(raw)
      if (Number.isNaN(n) || n < 0 || n > 1) {
        setError('Voting thresholds are a number between 0 and 1. For example 0.667 is two thirds.')
        return
      }
      run({ set: { [key]: n } }, key)
    } else {
      run({ set: { [key]: raw } }, key)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{SECTIONS[section].title}</CardTitle>
        <CardDescription>{SECTIONS[section].description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {SETTINGS_REGISTRY.filter((def) => def.key.startsWith(`${section}.`)).map((def) => {
          const resolved = effectiveSettings[def.key]
          if (!resolved) return null
          const isNumeric = def.key.startsWith('governance.')
          const effective = resolved.value === undefined ? '—' : String(resolved.value)
          const draft = drafts[def.key] ?? ''
          return (
            <div
              key={def.key}
              className="flex items-center justify-between gap-4 py-3 border-b border-border last:border-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{def.label}</p>
                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  {resolved.locked && <Lock size={11} className="shrink-0" />}
                  {resolved.locked
                    ? `Locked by ${describeSettingsTier(resolved.source, { national: nationalName, overseer: overseerName })}`
                    : sourceLabel(resolved.source)}
                  {savedKey === def.key && (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      · Saved
                    </span>
                  )}
                </p>
              </div>
              {resolved.locked ? (
                <span className="shrink-0 text-sm font-medium text-foreground">{effective}</span>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type={isNumeric ? 'number' : 'text'}
                    {...(isNumeric ? { step: 0.01, min: 0, max: 1 } : {})}
                    value={draft}
                    onChange={(e) => {
                      setDrafts((d) => ({ ...d, [def.key]: e.target.value }))
                      setSavedKey('')
                    }}
                    placeholder={effective}
                    aria-label={def.label}
                    className="w-40 px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                  />
                  <button
                    type="button"
                    onClick={() => save(def.key, isNumeric)}
                    disabled={isPending || !draft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
                  >
                    Save
                  </button>
                  {resolved.source === 'group' && (
                    <button
                      type="button"
                      onClick={() => run({ clear: [def.key] }, def.key)}
                      disabled={isPending}
                      title="Go back to the inherited value"
                      aria-label={`Go back to the inherited value for ${def.label}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50 transition-colors"
                    >
                      <RotateCcw size={15} />
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {error && <p className="text-sm text-destructive pt-2">{error}</p>}
      </CardContent>
    </Card>
  )
}
