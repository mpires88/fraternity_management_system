import Link from 'next/link'
import { BrandLogo } from '@/components/shared/brand-logo'
import { PRODUCT_NAME } from '@/lib/constants/product'

/** Field, button and message styles shared by the signed-out screens. */
export const AUTH_LABEL = 'block text-sm font-medium text-foreground'
export const AUTH_INPUT =
  'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground shadow-(--surface-shadow) outline-none transition focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20'
export const AUTH_BUTTON =
  'flex h-11 w-full items-center justify-center rounded-xl bg-brand text-sm font-medium text-brand-foreground shadow-(--surface-shadow) transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50'
export const AUTH_ERROR = 'rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive'
export const AUTH_BACK =
  'inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand'

/**
 * Frame for the signed-out screens: the form on the left, and on wide
 * screens a brand panel on the right (the doorway from the logo, drawn large).
 * The panel is decoration — everything a person needs is in the left column.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex min-h-screen flex-col px-6 py-6 sm:px-10">
        <Link href="/" aria-label={`${PRODUCT_NAME} home`} className="inline-flex self-start">
          <BrandLogo />
        </Link>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-xs text-muted-foreground">
          {PRODUCT_NAME} is invitation-only. No invitation yet? Ask your chapter officers.
        </p>
      </div>

      <aside
        aria-hidden="true"
        className="relative m-3 hidden overflow-hidden rounded-3xl bg-[oklch(0.45_0.15_270)] lg:flex lg:flex-col"
      >
        <svg
          aria-hidden="true"
          viewBox="0 -250 600 760"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 h-full w-full"
          fill="none"
          stroke="white"
          strokeLinecap="round"
        >
          <path d="M60 760V330a240 240 0 0 1 480 0v430" strokeWidth="2" opacity="0.16" />
          <path d="M130 760V330a170 170 0 0 1 340 0v430" strokeWidth="2" opacity="0.2" />
          <path d="M200 760V330a100 100 0 0 1 200 0v430" strokeWidth="2" opacity="0.28" />
          <path d="M250 760V335a50 50 0 0 1 100 0v425z" fill="white" stroke="none" opacity="0.14" />
        </svg>
        <div className="relative p-12">
          <p className="max-w-sm text-4xl font-semibold leading-[1.1] tracking-tight text-balance text-white">
            Your chapter, all in one place.
          </p>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-white/80">
            The private home for your chapter&apos;s members, officers, and alumni.
          </p>
        </div>
      </aside>
    </div>
  )
}
