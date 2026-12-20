'use client'

import { Lock, LockOpen, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { updateParentOrgSettings } from '@/actions/platform-admin.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { Button, Input, Label } from '@/components/platform-admin/pa-ui'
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
              platformDefault !== undefined
                ? `${platformDefault} (platform default)`
                : 'Platform default'
            }
          />
        </div>
        {def.lockable && (
          <button
            type="button"
            aria-pressed={isLocked}
            title={
              !hasValue
                ? 'Set a value to lock it'
                : isLocked
                  ? 'Locked: chapters cannot change it'
                  : 'Not locked: chapters may change it'
            }
            disabled={!hasValue}
            onClick={() => toggleLock(def.key)}
            className={`flex h-[42px] w-[92px] shrink-0 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-colors disabled:opacity-40 ${
              isLocked
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-border text-muted-foreground hover:bg-accent'
            }`}
          >
            {isLocked ? (
              <Lock size={12} aria-hidden="true" />
            ) : (
              <LockOpen size={12} aria-hidden="true" />
            )}
            {isLocked ? 'Locked' : 'Lock'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Default wording</CardTitle>
          <CardDescription>
            The words its chapters use. Lock one and a chapter cannot change it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {TERMINOLOGY_KEYS.map((def) => settingRow(def, 'text'))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Voting rules</CardTitle>
          <CardDescription>
            Fractions between 0 and 1 (0.667 is two thirds). The bid vote threshold covers standard
            bid votes only.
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
            Used when a chapter is set up, on top of the platform list. Chapters already here are
            not changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {FEATURE_CATALOG.map((f) => {
            const state = features[f.key] === undefined ? 'inherit' : features[f.key] ? 'on' : 'off'
            const platformOn = platformFeatures[f.key] === true
            return (
              <div key={f.key} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-medium text-foreground">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{f.description}</p>
                </div>
                <select
                  value={state}
                  onChange={(e) => setFeature(f.key, e.target.value as 'inherit' | 'on' | 'off')}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                >
                  <option value="inherit">Platform default ({platformOn ? 'on' : 'off'})</option>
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
          <CardDescription>Starter requirements and positions a new chapter gets.</CardDescription>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No templates yet. New chapters get the built-in starter roles and statuses.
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
                    <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand">
                      Default
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={isPending}>
          <Save size={14} aria-hidden="true" />
          {isPending ? 'Saving...' : 'Save changes'}
        </Button>
        {saved && (
          <span role="status" className="text-sm font-semibold text-success">
            Saved
          </span>
        )}
      </div>
    </div>
  )
}
