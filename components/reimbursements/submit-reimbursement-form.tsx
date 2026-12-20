'use client'

import { Paperclip, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { submitReimbursement } from '@/actions/reimbursements.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { createClient } from '@/lib/supabase/client'
import { todayLocal } from '@/lib/utils/dates'
import { ERROR_BANNER, type Proposal } from './reimbursement-status'

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

/** Request form: amount, date, what it was for, budget area, receipts. */
export function SubmitForm({
  proposals,
  personId,
  termId,
  onSubmitted,
  onCancel,
}: {
  proposals: Proposal[]
  personId: string
  termId: string | null
  onSubmitted: () => void
  onCancel: () => void
}) {
  const [form, setForm] = useState({
    amount: '',
    description: '',
    occurred_on: todayLocal(),
    proposal_id: '',
  })
  const [uploading, setUploading] = useState(false)
  const [receiptPaths, setReceiptPaths] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onError = setError
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleUpload(file: File) {
    if (file.size > MAX_RECEIPT_BYTES) {
      onError('That file is too large. The limit is 10 MB.')
      return
    }
    setError(null)
    setUploading(true)
    try {
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `${personId}/${Date.now()}.${ext}`
      const supabase = createClient()
      const { error } = await supabase.storage
        .from('receipts')
        .upload(path, file, { contentType: file.type })
      if (error) {
        onError(`Upload failed: ${error.message}`)
        return
      }
      setReceiptPaths((prev) => [...prev, path])
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.amount || !form.description) return
    setError(null)
    setSubmitting(true)
    try {
      const result = await submitReimbursement({
        amount: Number.parseFloat(form.amount),
        description: form.description.trim(),
        occurred_on: form.occurred_on,
        receipt_paths: receiptPaths.length > 0 ? receiptPaths : null,
        proposal_id: form.proposal_id || null,
        term_id: termId,
      })
      if (result.success) {
        onSubmitted()
      } else {
        onError(result.error ?? 'Could not send the request. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      title="Request reimbursement"
      description="For money you spent yourself on something for the group."
      onClose={onCancel}
      wide
      footer={
        <>
          <button type="button" onClick={onCancel} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          <button
            type="submit"
            form="submit-reimbursement"
            disabled={submitting || uploading || !form.amount || !form.description}
            className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
          >
            {submitting ? 'Sending…' : 'Send request'}
          </button>
        </>
      }
    >
      <form id="submit-reimbursement" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="r-amount" className={FIELD_LABEL}>
              Amount ($)
            </label>
            <input
              id="r-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0.00"
              required
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="r-date" className={FIELD_LABEL}>
              Date you paid
            </label>
            <input
              id="r-date"
              type="date"
              value={form.occurred_on}
              onChange={(e) => setForm({ ...form, occurred_on: e.target.value })}
              required
              className={FIELD_INPUT}
            />
          </div>
        </div>
        <div>
          <label htmlFor="r-desc" className={FIELD_LABEL}>
            What did you buy?
          </label>
          <input
            id="r-desc"
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Food for the chapter event, printer ink…"
            required
            maxLength={1000}
            className={FIELD_INPUT}
          />
        </div>
        {proposals.length > 0 && (
          <div>
            <label htmlFor="r-area" className={FIELD_LABEL}>
              Whose budget does it come from?
            </label>
            <select
              id="r-area"
              value={form.proposal_id}
              onChange={(e) => setForm({ ...form, proposal_id: e.target.value })}
              className={FIELD_INPUT}
            >
              <option value="">General / not sure</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.budget_title})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              That officer approves it first. If you pick General / not sure, it goes straight to
              the treasurer.
            </p>
          </div>
        )}
        <div>
          <span className={FIELD_LABEL}>Receipts</span>
          <div className="flex items-center gap-2 flex-wrap">
            {receiptPaths.map((path, i) => (
              <span
                key={path}
                className="inline-flex items-center gap-1.5 rounded-full bg-muted pl-3 pr-1.5 py-1 text-[13px] text-foreground"
              >
                Receipt {i + 1}
                <button
                  type="button"
                  aria-label={`Remove receipt ${i + 1}`}
                  onClick={() => setReceiptPaths((prev) => prev.filter((p) => p !== path))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1 text-[13px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50 transition-colors"
            >
              <Paperclip size={13} />
              {uploading ? 'Uploading…' : 'Add a receipt'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf"
              aria-label="Upload receipt photo"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleUpload(file)
                e.target.value = ''
              }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            A photo or PDF of each receipt, up to 10 MB. The officer and treasurer look at these
            before paying.
          </p>
        </div>
      </form>
    </FormDialog>
  )
}
