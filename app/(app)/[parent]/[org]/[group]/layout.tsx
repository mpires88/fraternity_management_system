import { notFound, redirect } from 'next/navigation'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { MobileBottomBar, MobileTopBar } from '@/components/layout/mobile-nav'
import { SetOrgCookie } from '@/components/layout/set-org-cookie'
import { BrandColorProvider } from '@/components/providers/brand-color-provider'
import { getGroupContext } from '@/dal/group-context'
import { OrgProvider } from '@/lib/context/org-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ parent: string; org: string; group: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const supabase = await createClient()

  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)

  if (!ctx || ctx.roles.length === 0) notFound()

  return (
    <OrgProvider value={ctx}>
      <BrandColorProvider>
        <SetOrgCookie groupId={ctx.group.id} />
        {/* Phone: top bar, page, bottom bar stacked. Desktop: sidebar beside the page. */}
        <div className="flex flex-col md:flex-row h-dvh overflow-hidden">
          <AppSidebar />
          <MobileTopBar />
          <main className="flex-1 min-h-0 overflow-y-auto bg-background">{children}</main>
          <MobileBottomBar />
        </div>
      </BrandColorProvider>
    </OrgProvider>
  )
}
