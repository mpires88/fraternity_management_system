'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateOrgDetails } from '@/actions/admin/update-settings.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_INPUT,
  S_LABEL,
  S_PRIMARY,
} from '@/components/admin/settings-card'
import type { AdminSettingsData } from '@/dal/admin'
import { getLabel, ORG_TYPE_LABELS } from '@/lib/constants/labels'

export function OrgDetailsTab({ settings }: { settings: AdminSettingsData }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [name, setName] = useState(settings.org.name)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setError('')
    setSaved(false)
    startTransition(async () => {
      const result = await updateOrgDetails({
        name,
        features: settings.org.features,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Name</CardTitle>
        <CardDescription>What members see at the top of the app.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div role="alert" className={S_ERROR}>
            {error}
          </div>
        )}
        <div className="max-w-md">
          <label htmlFor="org-name" className={S_LABEL}>
            Organization name
          </label>
          <input
            id="org-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setSaved(false)
            }}
            className={`${S_INPUT} w-full px-3.5 py-2.5`}
          />
        </div>
        <dl className="grid max-w-md grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[13px] text-muted-foreground">Kind</dt>
            <dd className="font-medium text-foreground">
              {getLabel(ORG_TYPE_LABELS, settings.org.org_type)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted-foreground">Web address name</dt>
            <dd className="font-mono text-[13px] text-foreground">{settings.org.slug}</dd>
          </div>
        </dl>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending || !name.trim() || name === settings.org.name}
            className={S_PRIMARY}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
          {saved && (
            <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              Saved
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
