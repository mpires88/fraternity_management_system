'use client'

import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

export const FIELD_LABEL = 'block text-[13px] font-semibold text-foreground mb-1.5'
export const FIELD_INPUT =
  'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

/** The shared frame for form and result windows (polls, documents). */
export function FormDialog({
  title,
  description,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer: ReactNode
  wide?: boolean
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={`grid-cols-[minmax(0,1fr)] gap-0 rounded-2xl p-0 max-h-[90dvh] overflow-y-auto ${wide ? 'sm:max-w-lg' : 'sm:max-w-md'}`}
      >
        <div className="space-y-4 p-5 sm:p-6">
          <div className="pr-8">
            <DialogTitle className="text-xl font-semibold tracking-tight leading-tight">
              {title}
            </DialogTitle>
            {description && <DialogDescription className="mt-1">{description}</DialogDescription>}
          </div>
          {children}
        </div>
        {/* Stays in view while a long form scrolls, so the buttons are never lost. */}
        <div className="sticky bottom-0 flex items-center justify-end gap-2 rounded-b-2xl border-t border-border bg-muted px-5 py-3.5 sm:px-6 sm:py-4">
          {footer}
        </div>
      </DialogContent>
    </Dialog>
  )
}
