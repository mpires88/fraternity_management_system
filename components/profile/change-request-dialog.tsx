'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { submitChangeRequest } from '@/actions/profile/change-request.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER } from '@/components/members/member-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'

export function ChangeRequestDialog({
  fieldName,
  fieldLabel,
  currentValue,
  groupId,
  onClose,
}: {
  fieldName: string
  fieldLabel: string
  currentValue: string | null
  groupId: string
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [requestedValue, setRequestedValue] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const what = fieldLabel.toLowerCase()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await submitChangeRequest({
        group_id: groupId,
        field_name: fieldName,
        current_value: currentValue,
        requested_value: requestedValue,
        reason: reason || undefined,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not send your request. Please try again.')
        return
      }
      setSubmitted(true)
      router.refresh()
    })
  }

  if (submitted) {
    return (
      <FormDialog
        title="Request sent"
        description={`An officer will review the change to your ${what}. Your profile updates once it is approved.`}
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm text-foreground">
          <span className="text-muted-foreground">Asked for: </span>
          <span className="font-medium">{requestedValue}</span>
        </p>
      </FormDialog>
    )
  }

  return (
    <FormDialog
      title={`Ask to change your ${what}`}
      description="An officer has to approve this before it changes."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="change-request-form"
            disabled={isPending || !requestedValue.trim()}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            {isPending ? 'Sending…' : 'Send request'}
          </button>
        </>
      }
    >
      <form id="change-request-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className={FIELD_LABEL}>On record now</p>
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm text-foreground">
            {currentValue || 'Not set'}
          </p>
        </div>
        <div>
          <label htmlFor="cr-value" className={FIELD_LABEL}>
            Change it to
          </label>
          <input
            id="cr-value"
            type="text"
            value={requestedValue}
            onChange={(e) => setRequestedValue(e.target.value)}
            required
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label htmlFor="cr-reason" className={FIELD_LABEL}>
            Why <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="cr-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className={`${FIELD_INPUT} resize-none`}
          />
        </div>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
