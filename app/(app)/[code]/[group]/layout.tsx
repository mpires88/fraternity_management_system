import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { FeedbackPanel } from '@/components/layout/feedback-panel'
import { MobileBottomBar, MobileTopBar } from '@/components/layout/mobile-nav'
import { SetOrgCookie } from '@/components/layout/set-org-cookie'
import { BrandColorProvider } from '@/components/providers/brand-color-provider'
import { LapseBanner, LapseLocked, NotInPlan } from '@/components/subscriptions/lapse-banner'
import { getGroupContext } from '@/dal/group-context'
import { getCurrentOrgCodeDal } from '@/dal/org-codes'
import { getOrgCodeByLegacySlugsDal } from '@/dal/orgs'
import { getGroupLapseDal } from '@/dal/subscriptions'
import { PRODUCT_NAME } from '@/lib/constants/product'
import { OrgProvider } from '@/lib/context/org-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { formatDay } from '@/lib/utils/dates'
import { groupNamesFromContext } from '@/lib/utils/group-names'
import { lapseBanner, lockedExplanation, openWhileLocked } from '@/lib/utils/lapse'
import { pageLeftOutByPlan } from '@/lib/utils/plan-features'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

/**
 * Old addresses carried the national and organization slugs where the code
 * and group now sit. If these two segments name an organization that way,
 * return the same page under its short code so stored notification links and
 * bookmarks keep working.
 */
async function legacyAddressRedirect(
  supabase: Awaited<ReturnType<typeof createClient>>,
  parentSlug: string,
  orgSlug: string
): Promise<string | null> {
  const pathname = (await headers()).get('x-pathname') ?? ''
  const rest = pathname.split('/').filter(Boolean).slice(2)
  if (rest.length === 0) return null
  const orgCode = await getOrgCodeByLegacySlugsDal(supabase, parentSlug, orgSlug)
  return orgCode ? `/${orgCode}/${rest.join('/')}` : null
}

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ code: string; group: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const supabase = await createClient()

  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)

  if (!ctx) {
    // A code this chapter used before: same page under the code it has now
    const current = await getCurrentOrgCodeDal(supabase, orgCode)
    if (current && current !== orgCode) {
      const pathname = (await headers()).get('x-pathname') ?? ''
      const rest = pathname.split('/').filter(Boolean).slice(1)
      redirect(`/${[current, ...(rest.length ? rest : [groupSlug])].join('/')}`)
    }
    // Not a code: maybe an old /parent-slug/org-slug/group/feature address
    const legacy = await legacyAddressRedirect(supabase, orgCode, groupSlug)
    if (legacy) redirect(legacy)
    notFound()
  }
  if (ctx.roles.length === 0) notFound()

  // An overdue subscription payment (Phase 28.3). 'ok' unless a platform
  // admin has turned the stages on and this group is past due.
  const lapse = await getGroupLapseDal(supabase, ctx.group.id)
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'
  const base = `/${orgCode}/${groupSlug}`
  const DAY = { month: 'long', day: 'numeric' } as const
  const banner = lapseBanner(lapse, isAdmin, {
    readOnlyOn: lapse.read_only_on ? formatDay(lapse.read_only_on, DAY) : null,
    locksOn: lapse.locks_on ? formatDay(lapse.locks_on, DAY) : null,
  })
  const rest = ((await headers()).get('x-pathname') ?? '').split('/').filter(Boolean).slice(2)
  const shut = lapse.stage === 'locked' && !openWhileLocked(rest.join('/'), isAdmin)
  const billingHref = `${base}/admin?tab=subscription`
  // Phase 28.7: a page whose feature the plan leaves out
  const leftOut = pageLeftOutByPlan(rest.join('/'), ctx.planFeatures)

  return (
    <OrgProvider value={ctx}>
      <BrandColorProvider>
        <SetOrgCookie groupId={ctx.group.id} />
        {/* Phone: top bar, page, bottom bar stacked. Desktop: sidebar beside the page. */}
        <div className="flex flex-col md:flex-row h-dvh overflow-hidden">
          <AppSidebar />
          <MobileTopBar />
          <main className="relative flex-1 min-h-0 overflow-y-auto bg-background">
            {banner && (
              <LapseBanner
                text={banner}
                serious={lapse.stage !== 'warning'}
                billingHref={isAdmin && lapse.reason === 'overdue' ? billingHref : null}
              />
            )}
            {shut ? (
              <LapseLocked
                groupName={groupNamesFromContext(ctx).short}
                explanation={lockedExplanation(lapse.reason, isAdmin, PRODUCT_NAME)}
                showBilling={isAdmin && lapse.reason === 'overdue'}
                billingHref={billingHref}
                issuesHref={`${base}/issues`}
              />
            ) : leftOut ? (
              <NotInPlan
                feature={leftOut}
                isAdmin={isAdmin}
                subscriptionHref={billingHref}
                homeHref={`${base}/dashboard`}
              />
            ) : (
              children
            )}
          </main>
          <FeedbackPanel groupId={ctx.group.id} />
          <MobileBottomBar />
        </div>
      </BrandColorProvider>
    </OrgProvider>
  )
}
