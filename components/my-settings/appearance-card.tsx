'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'
import { Panel } from '@/components/members/member-styles'

const subscribeNever = () => () => {}
const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
] as const

/** Light or dark, remembered on this device (the same switch as the side menu). */
export function AppearanceCard() {
  const { resolvedTheme, setTheme } = useTheme()
  // The theme is only known in the browser
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  )
  const current = mounted ? resolvedTheme : undefined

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
    </Panel>
  )
}
