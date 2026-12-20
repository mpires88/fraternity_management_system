'use client'

import { Check, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Panel } from '@/components/members/member-styles'
import {
  getAllPalettes,
  getOrgPalette,
  setActivePalette,
} from '@/components/providers/brand-color-provider'
import { useOrg } from '@/lib/context/org-context'

const subscribeNever = () => () => {}
const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
] as const

/** Light or dark and the accent colors, both remembered on this device. */
export function AppearanceCard() {
  const { resolvedTheme, setTheme } = useTheme()
  // The theme is only known in the browser
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  )
  const current = mounted ? resolvedTheme : undefined

  const { parentOrg } = useOrg()
  const palettes = getAllPalettes(
    getOrgPalette(parentOrg?.primary_color ?? null, parentOrg?.secondary_color ?? null)
  )
  const [paletteId, setPaletteId] = useState('org')
  // With no organization palette the stored 'org' choice falls back to the first one
  const activeId = palettes.some((p) => p.id === paletteId) ? paletteId : palettes[0]?.id
  useEffect(() => {
    const read = () => setPaletteId(localStorage.getItem('brand-palette') ?? 'org')
    read()
    window.addEventListener('brand-theme-change', read)
    return () => window.removeEventListener('brand-theme-change', read)
  }, [])

  return (
    <Panel title="Appearance">
      <p className="-mt-2 mb-4 text-sm text-muted-foreground">
        How the app looks on this device. Other devices keep their own setting.
      </p>
      <fieldset>
        <legend className="sr-only">Light or dark</legend>
        <div className="inline-flex gap-1 rounded-full border border-border bg-muted/50 p-1">
          {OPTIONS.map(({ value, label, Icon }) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                current === value
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <input
                type="radio"
                name="appearance"
                value={value}
                checked={current === value}
                onChange={() => setTheme(value)}
                className="sr-only"
              />
              <Icon size={14} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-2 text-[13px] font-semibold text-foreground">Colors</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(mounted ? palettes : []).map((p) => (
            <label
              key={p.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                activeId === p.id ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent/50'
              }`}
            >
              <input
                type="radio"
                name="palette"
                value={p.id}
                checked={activeId === p.id}
                onChange={() => {
                  setPaletteId(p.id)
                  setActivePalette(p.id)
                }}
                className="sr-only"
              />
              <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                {p.colors.map((color) => (
                  <span
                    key={color}
                    className="h-4 w-4 rounded-full border border-border"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
              <span className="flex-1 text-sm font-medium text-foreground">{p.name}</span>
              {activeId === p.id && (
                <Check size={15} className="shrink-0 text-brand" aria-hidden="true" />
              )}
            </label>
          ))}
        </div>
      </fieldset>
    </Panel>
  )
}
