'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { updateAssignmentStatus } from '@/actions/requirements/manage-requirement.action'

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

export const PILL =
  'inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors'
export const PILL_BRAND = 'bg-brand text-brand-foreground hover:bg-brand-hover'
export const PILL_DESTRUCTIVE = 'bg-destructive text-white hover:bg-destructive/90'
export const PILL_QUIET = 'border border-border bg-background text-foreground hover:bg-accent'
