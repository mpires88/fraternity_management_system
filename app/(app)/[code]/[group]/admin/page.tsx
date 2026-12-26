import { notFound, redirect } from 'next/navigation'
import { AdminPanel } from '@/components/admin/admin-panel'
import { getAdminSettings } from '@/dal/admin'
import { getPendingChangeRequests } from '@/dal/change-requests'
import { getEventCategoriesDal } from '@/dal/events'
import { getGroupContext } from '@/dal/group-context'
import { getAssignableMembersDal } from '@/dal/housing'
import { getSubgroupOptionsDal } from '@/dal/lookups'
import { getCategoryMinutesDal, getMeetingTemplatesDal } from '@/dal/meetings'
import { getOverseerTierDal } from '@/dal/platform-settings'
import { getPositionsForGroupDal } from '@/dal/positions'
import {
  getGroupSubscriptionDal,
  listGroupPaymentsDal,
  listPeopleApprovalsDal,
} from '@/dal/subscriptions'
import { isPlatformAdmin } from '@/lib/auth/org-context'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { groupNamesFromContext } from '@/lib/utils/group-names'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const { tab } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()
  const perms = resolvePermissionsFromContext(ctx)

  if (perms.access_level !== 'full') notFound()

  const [
    settings,
    changeRequests,
    isSuperUser,
    positions,
    members,
    overseer,
    eventCategories,
    subgroups,
    categoryMinutes,
    meetingTemplates,
    subscription,
    payments,
    peopleApprovals,
  ] = await Promise.all([
    getAdminSettings(supabase, ctx.group.id),
    getPendingChangeRequests(supabase, ctx.group.id),
    isPlatformAdmin(supabase),
    getPositionsForGroupDal(supabase, ctx.group.id),
    getAssignableMembersDal(supabase, ctx.group.id),
    getOverseerTierDal(supabase, ctx.group.id),
    getEventCategoriesDal(supabase, ctx.group.id),
    getSubgroupOptionsDal(supabase, ctx.group.id),
    getCategoryMinutesDal(supabase, ctx.group.id),
    getMeetingTemplatesDal(supabase, ctx.group.id),
    getGroupSubscriptionDal(supabase, ctx.group.id),
    listGroupPaymentsDal(supabase, ctx.group.id),
    listPeopleApprovalsDal(supabase, ctx.group.id),
  ])
  if (!settings) notFound()

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="mb-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          How {groupNamesFromContext(ctx).short} is set up. Changes here affect every member of this
          group.
        </p>
      </div>

      <AdminPanel
        initialTab={tab}
        settings={settings}
        isSuperUser={isSuperUser}
        changeRequests={changeRequests}
        positions={positions}
        members={members}
        eventCategories={eventCategories}
        subgroups={subgroups}
        categoryMinutes={categoryMinutes}
        meetingTemplates={meetingTemplates}
        groupName={groupNamesFromContext(ctx).short}
        effectiveSettings={ctx.effectiveSettings}
        nationalName={ctx.parentOrg?.name ?? null}
        overseerName={overseer?.overseerName ?? null}
        subscription={subscription}
        payments={payments}
        peopleApprovals={peopleApprovals}
      />
    </div>
  )
}
