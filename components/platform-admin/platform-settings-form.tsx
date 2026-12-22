'use client'

import { Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updatePlatformSettings } from '@/actions/platform-admin.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { Button, Input, Label } from '@/components/platform-admin/pa-ui'
import type { PlatformSettingsRow } from '@/dal/platform-settings'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import { SETTINGS_REGISTRY } from '@/lib/utils/settings'

const TERMINOLOGY_KEYS = SETTINGS_REGISTRY.filter((d) => d.key.startsWith('terminology.'))
const GOVERNANCE_KEYS = SETTINGS_REGISTRY.filter((d) => d.key.startsWith('governance.'))

export function PlatformSettingsForm({ settings }: { settings: PlatformSettingsRow }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const [productName, setProductName] = useState(settings.product_name)
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? '')
  const [supportEmail, setSupportEmail] = useState(settings.support_email ?? '')
  const [primaryDomain, setPrimaryDomain] = useState(settings.primary_domain ?? '')
  const [features, setFeatures] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      FEATURE_CATALOG.map((f) => [f.key, settings.default_features[f.key] === true])
    )
  )
  // Dot-keyed drafts for the registry keys; sub-keyed extras outside the
  // registry survive a save untouched
  const [values, setValues] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {}
    for (const def of TERMINOLOGY_KEYS) {
      const v = settings.default_terminology[def.key.split('.')[1]]
      if (typeof v === 'string') out[def.key] = v
    }
    for (const def of GOVERNANCE_KEYS) {
      const v = settings.default_governance[def.key.split('.')[1]]
      if (typeof v === 'number') out[def.key] = String(v)
    }
    return out
  })

  function handleSave() {
    setError('')
    setSaved(false)

    const registrySubs = new Set(SETTINGS_REGISTRY.map((d) => d.key.split('.')[1]))
    const terminology: Record<string, string> = {}
    for (const [k, v] of Object.entries(settings.default_terminology)) {
      if (!registrySubs.has(k) && typeof v === 'string') terminology[k] = v
    }
    const governance: Record<string, number> = {}
    for (const [k, v] of Object.entries(settings.default_governance)) {
      if (!registrySubs.has(k) && typeof v === 'number') governance[k] = v
    }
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

    startTransition(async () => {
      const result = await updatePlatformSettings({
        product_name: productName.trim(),
        logo_url: logoUrl.trim() || null,
        support_email: supportEmail.trim() || null,
        primary_domain: primaryDomain.trim() || null,
        default_features: features,
        default_terminology: terminology,
        default_governance: governance,
      })
      if (!result.success) {
        setError(result.error ?? 'Failed to save')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Name and logo</CardTitle>
          <CardDescription>
            The name and logo everyone sees, and where help requests go.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Product name</Label>
            <Input
              id="product-name"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="logo-url">Logo web address</Label>
            <Input
              id="logo-url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
            />
            {logoUrl.trim() && (
              <div className="mt-2 p-3 rounded-xl border border-border bg-muted/40 inline-block">
                {/* biome-ignore lint/performance/noImgElement: external URL, domain unknown at build time */}
                <img
                  src={logoUrl.trim()}
                  alt="Logo preview"
                  className="max-h-16 max-w-32 object-contain"
                />
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="support-email">Support email</Label>
              <Input
                id="support-email"
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="support@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="primary-domain">Main web address</Label>
              <Input
                id="primary-domain"
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                placeholder="app.example.com"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Features a new chapter starts with</CardTitle>
          <CardDescription>
            Used when a chapter is set up, unless its national has its own list. Chapters already
            here keep what they have.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {FEATURE_CATALOG.map((f) => (
            <label
              key={f.key}
              className="flex items-center justify-between py-2.5 cursor-pointer hover:bg-accent/50 -mx-4 px-4 rounded transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-foreground">{f.label}</p>
                <p className="text-xs text-muted-foreground">{f.description}</p>
              </div>
              <button
                onClick={() => {
                  setFeatures((prev) => ({ ...prev, [f.key]: !prev[f.key] }))
                  setSaved(false)
                }}
                className={`relative w-9 h-5 rounded-full transition-colors ${features[f.key] ? 'bg-brand' : 'bg-input'}`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${features[f.key] ? 'translate-x-4' : ''}`}
                />
              </button>
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default wording and voting rules</CardTitle>
          <CardDescription>
            Used when neither the national nor the chapter has set a value. Voting rules are
            fractions between 0 and 1 (0.667 is two thirds).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {TERMINOLOGY_KEYS.map((def) => (
            <div key={def.key} className="space-y-2">
              <Label htmlFor={def.key}>{def.label}</Label>
              <Input
                id={def.key}
                value={values[def.key] ?? ''}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                  setSaved(false)
                }}
                placeholder="Not set"
              />
            </div>
          ))}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GOVERNANCE_KEYS.map((def) => (
              <div key={def.key} className="space-y-2">
                <Label htmlFor={def.key}>{def.label}</Label>
                <Input
                  id={def.key}
                  type="number"
                  step={0.01}
                  min={0}
                  max={1}
                  value={values[def.key] ?? ''}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                    setSaved(false)
                  }}
                  placeholder="Not set"
                />
              </div>
            ))}
          </div>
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
        <Button onClick={handleSave} disabled={isPending || !productName.trim()}>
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
