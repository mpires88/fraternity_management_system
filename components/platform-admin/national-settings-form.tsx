'use client'

import { Lock, LockOpen, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { updateParentOrgSettings } from '@/actions/platform-admin.action'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { NationalOrgTemplateRow, ParentOrgRow } from '@/dal/platform-admin'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import { nationalTierFromJson, SETTINGS_REGISTRY } from '@/lib/utils/settings'

type Props = {
  org: ParentOrgRow
  templates: NationalOrgTemplateRow[]
  /** Flattened platform-tier values (dot keys) — shown as inherit hints */
  platformValues: Record<string, unknown>
  /** Platform default-on feature set — the base the national tier overlays */
  platformFeatures: Record<string, boolean>
}

const TERMINOLOGY_KEYS = SETTINGS_REGISTRY.filter((d) => d.key.startsWith('terminology.'))
const GOVERNANCE_KEYS = SETTINGS_REGISTRY.filter((d) => d.key.startsWith('governance.'))

export function NationalSettingsForm({ org, templates, platformValues, platformFeatures }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  // nationalTierFromJson also surfaces the pre-16.5 top-level bid threshold
  // as governance.bid_vote_threshold, so legacy config prefills correctly
  const initial = useMemo(() => nationalTierFromJson(org.settings), [org.settings])
  const [values, setValues] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {}
    for (const def of SETTINGS_REGISTRY) {
      const v = initial?.values[def.key]
      if (v !== undefined) out[def.key] = String(v)
    }
    return out
  })
  const [locked, setLocked] = useState<Record<string, boolean>>(() => ({
    ...(initial?.locked ?? {}),
  }))
  const [features, setFeatures] = useState<Record<string, boolean>>(() => {
    const raw = org.settings?.features_default
    return raw && typeof raw === 'object' && !Array.isArray(raw)
      ? { ...(raw as Record<string, boolean>) }
      : {}
  })

  function setValue(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }))
    // A lock with no value at this tier is inert — drop it with the value
    if (!v.trim()) setLocked((prev) => ({ ...prev, [key]: false }))
    setSaved(false)
  }

  function toggleLock(key: string) {
    setLocked((prev) => ({ ...prev, [key]: !prev[key] }))
    setSaved(false)
  }

  function setFeature(key: string, state: 'inherit' | 'on' | 'off') {
    setFeatures((prev) => {
      const next = { ...prev }
      if (state === 'inherit') delete next[key]
      else next[key] = state === 'on'
      return next
    })
    setSaved(false)
  }

  function handleSave() {
    setError('')
    setSaved(false)

    const terminology: Record<string, string> = {}
    const governance: Record<string, number> = {}
    for (const def of SETTINGS_REGISTRY) {
      const raw = (values[def.key] ?? '').trim()
      if (!raw) continue
      const sub = def.key.split('.')[1]
      if (def.key.startsWith('terminology.')) {
        terminology[sub] = raw
      } else {
        const n = Number(raw)
        if (Number.isNaN(n) || n < 0 || n > 1) {
          setError(`${def.label} must be a number between 0 and 1`)
          return
        }
        governance[sub] = n
      }
    }
    const cleanLocked = Object.fromEntries(
      Object.entries(locked).filter(([key, on]) => on && (values[key] ?? '').trim() !== '')
    )

    startTransition(async () => {
      const result = await updateParentOrgSettings({
        id: org.id,
        settings: { terminology, governance, features_default: features, locked: cleanLocked },
      })
      if (!result.success) {
        setError(result.error ?? 'Failed to save')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  function settingRow(def: (typeof SETTINGS_REGISTRY)[number], inputType: 'text' | 'number') {
    const platformDefault = platformValues[def.key]
    const hasValue = (values[def.key] ?? '').trim() !== ''
    const isLocked = !!locked[def.key]
    return (
      <div key={def.key} className="flex items-end gap-3">
        <div className="flex-1 space-y-2">
          <Label htmlFor={def.key}>{def.label}</Label>
          <Input
            id={def.key}
            type={inputType}
            {...(inputType === 'number' ? { step: 0.01, min: 0, max: 1 } : {})}
            value={values[def.key] ?? ''}
            onChange={(e) => setValue(def.key, e.target.value)}
            placeholder={
              platformDefault !== undefined ? `${platformDefault} (platform default)` : 'Inherit'
            }
          />
        </div>
        {def.lockable && (
          <Button
            variant={isLocked ? 'default' : 'outline'}
            size="icon"
            title={
              !hasValue
                ? 'Set a value to lock it'
                : isLocked
                  ? 'Locked — chapters cannot override'
                  : 'Unlocked — chapters may override'
            }
            disabled={!hasValue}
            onClick={() => toggleLock(def.key)}
          >
            {isLocked ? <Lock size={14} /> : <LockOpen size={14} />}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Terminology defaults</CardTitle>
          <CardDescription>
            Labels chapters inherit. The lock forces the value — a locked key cannot be overridden
            in a chapter&apos;s settings (enforced when the chapter saves, not just hidden).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {TERMINOLOGY_KEYS.map((def) => settingRow(def, 'text'))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Governance policy</CardTitle>
          <CardDescription>
            Fractions between 0 and 1 (0.667 = two thirds). The bid vote threshold applies to
            standard bid votes; legacy-prospect thresholds stay per-group.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {GOVERNANCE_KEYS.map((def) => settingRow(def, 'number'))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default features for new chapters</CardTitle>
          <CardDescription>
            Applied when a chapter is provisioned, on top of the platform default-on set. Existing
            chapters are not changed — manage those in each group&apos;s admin settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {FEATURE_CATALOG.map((f) => {
            const state = features[f.key] === undefined ? 'inherit' : features[f.key] ? 'on' : 'off'
            const platformOn = platformFeatures[f.key] === true
            return (
              <div
                key={f.key}
                className="flex items-center justify-between py-2.5 -mx-4 px-4 rounded"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{f.description}</p>
                </div>
                <select
                  value={state}
                  onChange={(e) => setFeature(f.key, e.target.value as 'inherit' | 'on' | 'off')}
                  className="px-2 py-1.5 border border-input rounded-lg text-sm bg-background text-foreground"
                >
                  <option value="inherit">Inherit ({platformOn ? 'On' : 'Off'})</option>
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </select>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chapter templates</CardTitle>
          <CardDescription>
            Default requirement and position packs applied at provisioning.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No templates yet — provisioning uses the built-in starter roles and statuses.
            </p>
          ) : (
            <ul className="space-y-2">
              {templates.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-sm text-foreground">
                  <span className="font-medium">{t.display_name}</span>
                  <span className="text-xs text-muted-foreground">{t.chapter_type}</span>
                  {t.term_structure && (
                    <span className="text-xs text-muted-foreground">· {t.term_structure}</span>
                  )}
                  {t.is_default && (
                    <span className="text-[10px] font-medium uppercase tracking-wide bg-brand/10 text-brand px-1.5 py-0.5 rounded">
                      Default
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={isPending}>
          <Save size={14} className="mr-1.5" />
          {isPending ? 'Saving...' : 'Save Settings'}
        </Button>
        {saved && <span className="text-sm text-success">Saved</span>}
      </div>
    </div>
  )
}
