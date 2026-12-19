import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PRODUCT_NAME } from '@/lib/constants/product'
import { createClient } from '@/lib/supabase/server'

/**
 * Public landing page. Deliberately general: it names no features, because
 * what a chapter sees depends on which modules are switched on for it.
 */
const POINTS = [
  {
    title: 'One sign-in',
    description:
      'Every group you belong to, from the chapter to the alumni board, behind one account.',
  },
  {
    title: 'Made for handovers',
    description:
      'Records stay with the chapter when officers change, so each new board starts informed.',
  },
  {
    title: 'Private to your chapter',
    description: 'Only invited members can sign in, and each sees only what their role allows.',
  },
]

export default async function LandingPage() {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  if (claimsData?.claims) redirect('/home')

  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(50%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_11%,transparent),transparent)]"
      />

      <nav className="relative border-b border-border/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            {PRODUCT_NAME}
          </span>
          <Link
            href="/login"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-foreground ring-1 ring-foreground/10 transition-colors hover:bg-accent"
          >
            Sign in
          </Link>
        </div>
      </nav>

      <main className="relative flex-1">
        <section className="mx-auto max-w-5xl px-6 pt-28 pb-24">
          <p className="text-sm font-medium text-brand">Private member portal · by invitation</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-balance text-foreground sm:text-6xl">
            Your chapter, all in one place.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {`${PRODUCT_NAME} is the private home for your chapter’s members, officers, and alumni. It is invitation-only: once your chapter is set up, every member gets an email invitation to sign in.`}
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-medium text-brand-foreground shadow-(--surface-shadow) transition-colors hover:bg-brand-hover"
            >
              Sign in
              <ArrowRight
                size={16}
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </Link>
            <p className="text-sm text-muted-foreground">
              No invitation yet? Ask your chapter officers.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 pb-24">
          <dl className="grid gap-x-10 gap-y-8 border-t border-border pt-10 sm:grid-cols-3">
            {POINTS.map((point) => (
              <div key={point.title}>
                <dt className="text-sm font-semibold text-foreground">{point.title}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {point.description}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="relative border-t border-border/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
          <p className="text-xs text-muted-foreground">{PRODUCT_NAME}</p>
          <Link
            href="/login"
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  )
}
