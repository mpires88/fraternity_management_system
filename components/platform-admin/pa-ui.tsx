import type * as React from 'react'
import { S_INPUT, S_PRIMARY, S_QUIET } from '@/components/admin/settings-card'
import { cn } from '@/lib/utils'

/**
 * Shared look for the platform admin screens. `Button`, `Input` and `Label`
 * keep the names of the `ui/*` parts they replace so a form only changes its
 * import. Cards come from `components/admin/settings-card`. No client code.
 */

export const PA_INPUT = `${S_INPUT} px-3.5 py-2.5`
export const PA_PRIMARY = S_PRIMARY
export const PA_QUIET = S_QUIET
export const PA_SUCCESS = 'rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm'
export const PA_PILL = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'
export const PA_PANEL = 'rounded-2xl border border-border bg-card'

export function PageHeader({
  title,
  description,
  aside,
}: {
  title: string
  description?: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {aside}
    </div>
  )
}

export function EmptyCard({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className={`${PA_PANEL} px-6 py-12 text-center`}>
      <p className="font-semibold text-foreground">{title}</p>
      {children && (
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
      )}
    </div>
  )
}

export function Button({ className, type = 'button', ...props }: React.ComponentProps<'button'>) {
  return <button type={type} className={cn(PA_PRIMARY, className)} {...props} />
}

export function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
  return <input type={type} className={cn(PA_INPUT, 'w-full', className)} {...props} />
}

export function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return (
    <label
      className={cn('block text-[13px] font-semibold text-foreground', className)}
      {...props}
    />
  )
}
