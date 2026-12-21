import { PRODUCT_NAME } from '@/lib/constants/product'
import { cn } from '@/lib/utils'

/**
 * The product mark: a doorway in a rounded tile (temporary logo, chosen
 * 2026-12-19). Always the platform's own indigo — it must not pick up a
 * chapter's brand colour. `app/favicon.ico` is rendered from the same drawing.
 */
export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect width="48" height="48" rx="12" className="fill-[oklch(0.45_0.15_270)]" />
      <path
        d="M15 37V22a9 9 0 0 1 18 0v15"
        fill="none"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M21 37V23a3 3 0 0 1 6 0v14z" fill="white" opacity="0.45" />
      <path d="M10 37h28" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

/** Mark + product name, for top bars and the sign-in page. */
export function BrandLogo({
  size = 24,
  className,
}: {
  /** Height of the mark in px; the name scales with it. */
  size?: number
  className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-foreground', className)}>
      <BrandMark size={size} />
      <span
        className="font-semibold tracking-tight whitespace-nowrap"
        style={{ fontSize: Math.round(size * 0.62) }}
      >
        {PRODUCT_NAME}
      </span>
    </span>
  )
}
