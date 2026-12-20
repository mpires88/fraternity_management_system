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
import { useOrg } from '@/lib/context/org-context'
import { orgCodeProblem } from '@/lib/utils/hrefs'

export function OrgDetailsTab({
  settings,
  canEditNames,
}: {
  settings: AdminSettingsData
  /** The database lets only platform administrators change an organization. */
  canEditNames: boolean
}) {
  const router = useRouter()
  const groupSlug = useOrg().group.slug
  const [isPending, startTransition] = useTransition()
  const [name, setName] = useState(settings.org.name)
  const [legalName, setLegalName] = useState(settings.org.legal_name ?? '')
  const [code, setCode] = useState(settings.org.code)
  const codeChanged = code.trim().toLowerCase() !== settings.org.code
  const codeProblem = codeChanged ? orgCodeProblem(code.trim().toLowerCase()) : null
  const unchanged =
    name.trim() === settings.org.name &&
    legalName.trim() === (settings.org.legal_name ?? '') &&
    !codeChanged
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setError('')
    setSaved(false)
    startTransition(async () => {
      const result = await updateOrgDetails({
        name,
        legalName,
        ...(codeChanged ? { code: code.trim().toLowerCase() } : {}),
        features: settings.org.features,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not save. Please try again.')
        return
      }
      if (codeChanged) {
        // Every address under the old code is gone: go to the same page under the new one
        router.replace(`/${code.trim().toLowerCase()}/${groupSlug}/admin`)
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Names</CardTitle>
        <CardDescription>
          One name for inside the app and to your national organization, one for everyone else.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div role="alert" className={S_ERROR}>
            {error}
          </div>
        )}
        {!canEditNames && (
          <p className="max-w-md rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
            Only a platform administrator can change these names. Ask them if one is wrong.
          </p>
        )}
        <div className="max-w-md">
          <label htmlFor="org-name" className={S_LABEL}>
            Chapter designation
          </label>
          <input
            id="org-name"
            type="text"
            value={name}
            disabled={!canEditNames}
            maxLength={120}
            aria-describedby="org-name-hint"
            onChange={(e) => {
              setName(e.target.value)
              setSaved(false)
            }}
            className={`${S_INPUT} w-full px-3.5 py-2.5 disabled:opacity-60`}
          />
          <p id="org-name-hint" className="mt-1.5 text-[13px] text-muted-foreground">
            What members and your national organization call you, for example “Epsilon Theta”. Shown
            at the top of the app.
          </p>
        </div>
        <div className="max-w-md">
          <label htmlFor="org-legal-name" className={S_LABEL}>
            Legal name
          </label>
          <input
            id="org-legal-name"
            type="text"
            value={legalName}
            disabled={!canEditNames}
            maxLength={200}
            placeholder="Not set"
            aria-describedby="org-legal-name-hint"
            onChange={(e) => {
              setLegalName(e.target.value)
              setSaved(false)
            }}
            className={`${S_INPUT} w-full px-3.5 py-2.5 disabled:opacity-60`}
          />
          <p id="org-legal-name-hint" className="mt-1.5 text-[13px] text-muted-foreground">
            The full name everyone else sees, for example “MIT Chapter of Sigma Nu”. Used on
            invitations, housing contracts, and wherever another group sees you. Leave it empty to
            use the designation instead.
          </p>
        </div>
        <div className="max-w-md">
          <label htmlFor="org-code" className={S_LABEL}>
            Web address code
          </label>
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-sm text-muted-foreground">
              /
            </span>
            <input
              id="org-code"
              type="text"
              value={code}
              disabled={!canEditNames}
              maxLength={32}
              spellCheck={false}
              autoCapitalize="none"
              aria-describedby="org-code-hint"
              aria-invalid={!!codeProblem}
              onChange={(e) => {
                setCode(e.target.value)
                setSaved(false)
              }}
              className={`${S_INPUT} w-full px-3.5 py-2.5 font-mono text-[13px] disabled:opacity-60`}
            />
            <span aria-hidden="true" className="whitespace-nowrap text-sm text-muted-foreground">
              /{groupSlug}/…
            </span>
          </div>
          <p
            id="org-code-hint"
            className={`mt-1.5 text-[13px] ${codeProblem ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {codeProblem ??
              (codeChanged
                ? 'Changing this breaks every existing link and bookmark to this organization, including links in old notifications.'
                : 'The short name at the start of every page address. Made automatically when the organization was set up.')}
          </p>
        </div>
        <dl className="max-w-md text-sm">
          <div>
            <dt className="text-[13px] text-muted-foreground">Kind</dt>
            <dd className="font-medium text-foreground">
              {getLabel(ORG_TYPE_LABELS, settings.org.org_type)}
            </dd>
          </div>
        </dl>
        {canEditNames && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending || name.trim().length < 2 || unchanged || !!codeProblem}
              className={S_PRIMARY}
            >
              {isPending ? 'Saving…' : 'Save'}
            </button>
            {saved && (
              <span role="status" className="text-sm font-semibold text-success">
                Saved
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
