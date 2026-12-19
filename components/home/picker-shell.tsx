import Link from 'next/link'
import { SignOutButton } from '@/components/layout/sign-out-button'
import { BrandLogo } from '@/components/shared/brand-logo'
import { PRODUCT_NAME } from '@/lib/constants/product'

/**
 * Page frame for the post-login pickers (which organization, which group):
 * a slim top bar with the product name and sign-out, then a heading and the
 * choices. Pure presentation — the pages fetch the data.
 */
export function PickerShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string | null
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(55%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_9%,transparent),transparent)]"
      />
      <header className="relative border-b border-border/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <Link href="/home" aria-label={`${PRODUCT_NAME} home`}>
            <BrandLogo />
          </Link>
          <SignOutButton />
        </div>
      </header>

      <main className="relative mx-auto max-w-5xl px-6 py-16">
        <div className="mb-10">
          {eyebrow && <p className="mb-2 text-sm font-medium text-brand">{eyebrow}</p>}
          <h1 className="text-4xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>
        </div>
        {children}
      </main>
    </div>
  )
}

/** Shared card chrome for one choice in a picker grid. */
export const PICKER_CARD_CLASS =
  'group flex h-full flex-col rounded-2xl bg-card p-5 ring-1 ring-foreground/10 shadow-(--surface-shadow) transition duration-200 hover:-translate-y-0.5 hover:ring-brand/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0'

export function PickerEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-card px-6 py-12 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
      {children}
    </div>
  )
}
