import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ReviewCases } from '@/components/requirements/review-cases'
import { getGroupContext } from '@/dal/group-context'
import { getStatusOptionsDal } from '@/dal/lookups'
import { getReviewCasesDal, runReviewReferralsDal } from '@/dal/requirement-review'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { reviewCommitteeSubgroupId } from '@/lib/utils/settings'

/** The review committee's cases: for its members and the group's admins. */
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ code: string; group: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const requirementsHref = `/${orgCode}/${groupSlug}/requirements`

  // Bring the list up to date first (it does nothing when nothing changed).
  await runReviewReferralsDal(supabase, ctx.group.id)
  const [list, statuses] = await Promise.all([
    getReviewCasesDal(supabase, ctx.group.id),
    getStatusOptionsDal(supabase, ctx.group.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <Link
        href={requirementsHref}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft size={14} />
        Back to Requirements
      </Link>
      {!list || !reviewCommitteeSubgroupId(ctx.effectiveSettings) ? (
        <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
          <p className="text-sm font-semibold text-foreground">Nothing to show here</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {list
              ? 'This group has not chosen a review committee. An admin can choose one in Settings, under Requirements.'
              : 'This page is for the review committee and the group’s admins.'}
          </p>
        </div>
      ) : (
        <ReviewCases
          list={list}
          statuses={statuses.map((s) => ({ id: s.id, name: s.name }))}
          requirementsHref={requirementsHref}
        />
      )}
    </div>
  )
}
