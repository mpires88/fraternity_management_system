import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { FeedbackPanel } from '@/components/layout/feedback-panel'
import { MobileBottomBar, MobileTopBar } from '@/components/layout/mobile-nav'
import { SetOrgCookie } from '@/components/layout/set-org-cookie'
import { BrandColorProvider } from '@/components/providers/brand-color-provider'
import { getGroupContext } from '@/dal/group-context'
import { getOrgCodeByLegacySlugsDal } from '@/dal/orgs'
import { OrgProvider } from '@/lib/context/org-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'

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
    // Not a code: maybe an old /parent-slug/org-slug/group/feature address
    const legacy = await legacyAddressRedirect(supabase, orgCode, groupSlug)
    if (legacy) redirect(legacy)
    notFound()
  }
  if (ctx.roles.length === 0) notFound()

  return (
    <OrgProvider value={ctx}>
      <BrandColorProvider>
        <SetOrgCookie groupId={ctx.group.id} />
        {/* Phone: top bar, page, bottom bar stacked. Desktop: sidebar beside the page. */}
        <div className="flex flex-col md:flex-row h-dvh overflow-hidden">
          <AppSidebar />
          <MobileTopBar />
          <main className="relative flex-1 min-h-0 overflow-y-auto bg-background">{children}</main>
          <FeedbackPanel groupId={ctx.group.id} />
          <MobileBottomBar />
        </div>
      </BrandColorProvider>
    </OrgProvider>
  )
}
