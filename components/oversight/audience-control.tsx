'use client'

import { Users } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { setOversightAudienceAction } from '@/actions/oversight.action'
import {
  OVERSIGHT_AUDIENCE_LABELS,
  OVERSIGHT_AUDIENCES,
  type OversightAudience,
} from '@/lib/utils/oversight'

/**
 * Admin-only: who in the overseeing group sees this group — its admins and
 * officers, or its admins only.
 */
export function AudienceControl({
  relationshipId,
  audience,
  viewerGroupName,
}: {
  relationshipId: string
  audience: OversightAudience
  viewerGroupName: string
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function change(next: OversightAudience) {
    setError(null)
    startTransition(async () => {
      const result = await setOversightAudienceAction({
        relationship_id: relationshipId,
        audience: next,
      })
      if (!result.success) setError(result.error ?? 'Could not save. Please try again.')
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-border bg-card px-4 py-3">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        <Users size={15} />
      </span>
      <label
        htmlFor={`audience-${relationshipId}`}
        className="flex-1 text-sm font-medium text-foreground"
      >
        Who in {viewerGroupName} can see this group
      </label>
      <select
        id={`audience-${relationshipId}`}
        value={audience}
        disabled={isPending}
        onChange={(e) => change(e.target.value as OversightAudience)}
        className="rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-50"
      >
        {OVERSIGHT_AUDIENCES.map((a) => (
          <option key={a} value={a}>
            {OVERSIGHT_AUDIENCE_LABELS[a]}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
