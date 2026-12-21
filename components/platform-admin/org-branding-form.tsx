'use client'

import { Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateParentOrg } from '@/actions/platform-admin.action'
import { Button, Input, Label } from '@/components/platform-admin/pa-ui'
import type { ParentOrgRow } from '@/dal/platform-admin'

type Props = {
  org: ParentOrgRow
}

export function OrgBrandingForm({ org }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [name, setName] = useState(org.name)
  const [abbreviation, setAbbreviation] = useState(org.abbreviation ?? '')
  const [primaryColor, setPrimaryColor] = useState(org.primary_color ?? '#000000')
  const [secondaryColor, setSecondaryColor] = useState(org.secondary_color ?? '#FFFFFF')
  const [logoUrl, setLogoUrl] = useState(org.logo_url ?? '')
  const [website, setWebsite] = useState(org.website ?? '')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleSave() {
    setError(null)
    startTransition(async () => {
      const result = await updateParentOrg({
        id: org.id,
        name: name.trim(),
        abbreviation: abbreviation.trim() || null,
        primary_color: primaryColor || null,
        secondary_color: secondaryColor || null,
        logo_url: logoUrl.trim() || null,
        website: website.trim() || null,
      })
      if (!result.success) {
        setError(result.error ?? 'That did not save. Try again.')
        return
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="abbreviation">Abbreviation</Label>
            <Input
              id="abbreviation"
              value={abbreviation}
              onChange={(e) => setAbbreviation(e.target.value)}
              placeholder="ΣΝ"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="primary-color">Main color</Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                id="primary-color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-border bg-background p-1"
              />
              <Input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="flex-1 font-mono text-sm"
                placeholder="#000000"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="secondary-color">Second color</Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                id="secondary-color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-border bg-background p-1"
              />
              <Input
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="flex-1 font-mono text-sm"
                placeholder="#FFFFFF"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-muted/40">
          <p className="text-xs font-medium text-muted-foreground mb-3">Preview</p>
          <div className="flex items-center gap-4">
            <div className="flex gap-2">
              <div
                className="w-12 h-12 rounded-lg border border-border"
                style={{ backgroundColor: primaryColor }}
              />
              <div
                className="w-12 h-12 rounded-lg border border-border"
                style={{ backgroundColor: secondaryColor }}
              />
            </div>
            <div>
              <p className="text-sm font-medium" style={{ color: primaryColor }}>
                {name}
              </p>
              <p className="text-xs text-muted-foreground">{abbreviation}</p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="logo-url">Logo web address</Label>
          <Input
            id="logo-url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.png"
          />
          {logoUrl && (
            <div className="mt-2 p-3 rounded-xl border border-border bg-muted/40 inline-block">
              {/* biome-ignore lint/performance/noImgElement: external URL, domain unknown at build time */}
              <img src={logoUrl} alt="Logo preview" className="max-h-16 max-w-32 object-contain" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="website">Website</Label>
          <Input
            id="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://example.org"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={isPending || !name.trim()}>
            <Save size={14} aria-hidden="true" />
            {isPending ? 'Saving…' : 'Save changes'}
          </Button>
          {saved && (
            <span role="status" className="text-sm font-semibold text-success">
              Saved
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
