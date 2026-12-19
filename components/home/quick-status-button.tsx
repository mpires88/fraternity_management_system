'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateAssignmentStatus } from '@/actions/requirements/manage-requirement.action'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE } from '@/components/home/pill-styles'

/** One-tap "Mark done" / "Submit" on a checklist row. */
export function QuickStatusButton({
  assignmentId,
  nextStatus,
  label,
  tone = 'brand',
}: {
  assignmentId: string
  nextStatus: 'complete' | 'submitted'
  label: string
  tone?: 'brand' | 'destructive'
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  function run() {
    setError('')
    startTransition(async () => {
      const result = await updateAssignmentStatus({ assignmentId, status: nextStatus })
      if (!result.success) {
        setError(result.error ?? 'Could not save')
        return
      }
      router.refresh()
    })
  }

  return (
    <span className="flex flex-col items-end gap-1 shrink-0">
      <button
        type="button"
        onClick={run}
        disabled={isPending}
        className={`${PILL} ${tone === 'destructive' ? PILL_DESTRUCTIVE : PILL_BRAND} disabled:opacity-60`}
      >
        {isPending ? 'Saving…' : label}
      </button>
      {error && (
        <span className="text-[11px] text-destructive max-w-[11rem] text-right">{error}</span>
      )}
    </span>
  )
}
