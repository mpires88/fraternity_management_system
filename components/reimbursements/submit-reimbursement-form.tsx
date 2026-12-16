'use client'

import { useRef, useState } from 'react'
import { submitReimbursement } from '@/actions/reimbursements.action'
import { createClient } from '@/lib/supabase/client'
import { todayLocal } from '@/lib/utils/dates'
import type { Proposal } from './reimbursement-status'

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024 // matches the bucket's file_size_limit

/** Request form: amount, date, what it was for, budget area, receipts. */
export function SubmitForm({
  proposals,
  personId,
  termId,
  onSubmitted,
  onCancel,
  onError,
}: {
  proposals: Proposal[]
  personId: string
  termId: string | null
  onSubmitted: () => void
  onCancel: () => void
  onError: (msg: string) => void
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
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleUpload(file: File) {
    if (file.size > MAX_RECEIPT_BYTES) {
      onError('Receipt file is too large — the limit is 10 MB')
      return
    }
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
        onError(result.error ?? 'Submit failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-border p-4 space-y-4">
      <div className="text-sm font-medium">New Reimbursement Request</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="r-amount" className="text-sm text-muted-foreground">
            Amount ($) *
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
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label htmlFor="r-date" className="text-sm text-muted-foreground">
            Date of expense *
          </label>
          <input
            id="r-date"
            type="date"
            value={form.occurred_on}
            onChange={(e) => setForm({ ...form, occurred_on: e.target.value })}
            required
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="r-desc" className="text-sm text-muted-foreground">
            What did you buy? *
          </label>
          <input
            id="r-desc"
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Food for chapter event, printer ink, etc."
            required
            maxLength={1000}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {proposals.length > 0 && (
          <div className="sm:col-span-2">
            <label htmlFor="r-area" className="text-sm text-muted-foreground">
              Budget area (whose budget does this fall under?)
            </label>
            <select
              id="r-area"
              value={form.proposal_id}
              onChange={(e) => setForm({ ...form, proposal_id: e.target.value })}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">General / not sure</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.budget_title})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Your request goes to that area&apos;s officer for approval. If you pick General / not
              sure, it goes straight to the treasurer.
            </p>
          </div>
        )}
        <div className="sm:col-span-2">
          <span className="text-sm text-muted-foreground">Receipt photos</span>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            {receiptPaths.map((path) => (
              <span
                key={path}
                className="text-xs bg-muted px-2 py-1 rounded flex items-center gap-1"
              >
                {path.split('/').pop()}
                <button
                  type="button"
                  aria-label={`Remove receipt ${path.split('/').pop()}`}
                  onClick={() => setReceiptPaths((prev) => prev.filter((p) => p !== path))}
                  className="text-muted-foreground hover:text-foreground"
                >
                  &times;
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="text-xs px-2 py-1 rounded border border-dashed border-border text-muted-foreground hover:bg-muted transition-colors"
            >
              {uploading ? 'Uploading...' : '+ Add receipt'}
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
          <p className="mt-1 text-xs text-muted-foreground">
            Attach a photo or PDF of each receipt — the officer and treasurer review these before
            paying out.
          </p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || !form.amount || !form.description}
          className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Submitting...' : 'Submit Request'}
        </button>
      </div>
    </form>
  )
}
