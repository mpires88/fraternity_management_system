import Link from 'next/link'

/**
 * Shown for a page that does not exist AND for a group the signed-in person
 * does not belong to — the two are deliberately indistinguishable, so the
 * page never confirms that a chapter exists to someone outside it.
 */
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-8">
      <div className="text-center max-w-sm">
        <h1 className="text-lg font-semibold text-foreground">Nothing to show here</h1>
        <p className="text-sm text-muted-foreground mt-2">
          This page does not exist, or your account does not have access to it. If you expected to
          see a chapter here, ask its admin to add you.
        </p>
        <Link
          href="/home"
          className="inline-block mt-5 px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Go to my groups
        </Link>
      </div>
    </div>
  )
}
