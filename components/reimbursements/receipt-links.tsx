'use client'

import { Paperclip } from 'lucide-react'
import { useState } from 'react'
import { getReceiptUrls } from '@/actions/reimbursements.action'
import type { ReimbursementWithDetails } from '@/dal/reimbursements'

/** "View N receipts" link; signed URLs are fetched on demand (the bucket is private). */
export function ReceiptLinks({
  item,
  onError,
}: {
  item: ReimbursementWithDetails
  onError: (msg: string) => void
}) {
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string> | null>(null)
  const [loadingReceipts, setLoadingReceipts] = useState(false)

  async function handleShowReceipts() {
    if (!item.receipt_paths?.length || loadingReceipts) return
    setLoadingReceipts(true)
    try {
      const result = await getReceiptUrls({ paths: item.receipt_paths })
      if (result.success && result.data) {
        setReceiptUrls(result.data)
      } else {
        onError('Could not load the receipts')
      }
    } finally {
      setLoadingReceipts(false)
    }
  }

  if (!item.receipt_paths?.length) return null
  const receiptPaths = item.receipt_paths

  return (
    <div className="text-[13px] mt-1.5">
      {receiptUrls ? (
        <span className="flex gap-3 flex-wrap">
          {receiptPaths.map((path, i) =>
            receiptUrls[path] ? (
              <a
                key={path}
                href={receiptUrls[path]}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-brand hover:underline"
              >
                Receipt {i + 1}
              </a>
            ) : (
              <span key={path} className="text-muted-foreground">
                Receipt {i + 1} (unavailable)
              </span>
            )
          )}
        </span>
      ) : (
        <button
          type="button"
          onClick={handleShowReceipts}
          disabled={loadingReceipts}
          className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline disabled:opacity-50"
        >
          <Paperclip size={13} />
          {loadingReceipts
            ? 'Loading receipts…'
            : `View ${receiptPaths.length} receipt${receiptPaths.length !== 1 ? 's' : ''}`}
        </button>
      )}
    </div>
  )
}
