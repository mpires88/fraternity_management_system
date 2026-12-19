'use client'

import { Lock, RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateGroupSettings } from '@/actions/admin/update-settings.action'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
export function TerminologyTab({ effectiveSettings, nationalName, overseerName }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [savedKey, setSavedKey] = useState('')

  function sourceLabel(source: string) {
    if (source === 'group') return 'Overridden here'
    if (source === 'national') return `Inherited from ${nationalName ?? 'national'}`
    if (source === 'overseer') return `Set by ${overseerName ?? 'the overseeing group'}`
    if (source === 'platform') return 'Platform default'
    return 'Not set'
  }

  function run(write: { set?: Record<string, string | number>; clear?: string[] }, key: string) {
    setError('')
    setSavedKey('')
    startTransition(async () => {
      const result = await updateGroupSettings(write)
      if (!result.success) {
        setError(result.error ?? 'Failed to save')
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
        setError('Governance values are fractions between 0 and 1 (0.667 = two thirds)')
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
        <CardTitle>Terminology &amp; Governance</CardTitle>
        <CardDescription>
          Effective values resolve group override → overseeing group → national default → platform
          default. Keys locked by a higher tier cannot be overridden here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {SETTINGS_REGISTRY.filter(
          (def) => def.key.startsWith('terminology.') || def.key.startsWith('governance.')
        ).map((def) => {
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
                <p className="text-sm font-medium text-foreground">{def.label}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  {resolved.locked && <Lock size={11} className="shrink-0" />}
                  {resolved.locked
                    ? `Locked by ${describeSettingsTier(resolved.source, { national: nationalName, overseer: overseerName })}`
                    : sourceLabel(resolved.source)}
                  {savedKey === def.key && <span className="text-success">· Saved</span>}
                </p>
              </div>
              {resolved.locked ? (
                <span className="text-sm text-muted-foreground shrink-0">{effective}</span>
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
                    className="w-36 px-2.5 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                  <button
                    onClick={() => save(def.key, isNumeric)}
                    disabled={isPending || !draft.trim()}
                    className="px-3 py-1.5 bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-foreground text-xs rounded-lg font-medium transition-colors"
                  >
                    Override
                  </button>
                  {resolved.source === 'group' && (
                    <button
                      onClick={() => run({ clear: [def.key] }, def.key)}
                      disabled={isPending}
                      title="Reset to inherited"
                      className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors"
                    >
                      <RotateCcw size={14} />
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
