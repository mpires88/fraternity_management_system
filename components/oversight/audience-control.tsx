'use client'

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
      if (!result.success) setError(result.error ?? 'Could not save')
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <label htmlFor={`audience-${relationshipId}`}>Who in {viewerGroupName} can see this</label>
      <select
        id={`audience-${relationshipId}`}
        value={audience}
        disabled={isPending}
        onChange={(e) => change(e.target.value as OversightAudience)}
        className="px-2 py-1 border border-input rounded-lg text-xs bg-background text-foreground"
      >
        {OVERSIGHT_AUDIENCES.map((a) => (
          <option key={a} value={a}>
            {OVERSIGHT_AUDIENCE_LABELS[a]}
          </option>
        ))}
      </select>
      {error && <span className="text-destructive">{error}</span>}
    </div>
  )
}
