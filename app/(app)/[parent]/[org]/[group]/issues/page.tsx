import { notFound, redirect } from 'next/navigation'
import { IssueList } from '@/components/issues/issue-list'
import { PageHeader } from '@/components/ui/page-header'
import { getGroupContext } from '@/dal/group-context'
import { getAssignableMembersDal } from '@/dal/housing'
import { getFacilitiesForOrgDal, getIssuesForGroupDal, getOverseeingGroupDal } from '@/dal/issues'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'

export default async function IssuesPage({
  params,
}: {
  params: Promise<{ parent: string; org: string; group: string }>
}) {
  const { parent: parentSlug, org: orgSlug, group: groupSlug } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { parentSlug, orgSlug, groupSlug }, user.id)
  if (!ctx) notFound()

  const canManage = canManageFromContext(ctx, 'houseManager')

  const [issues, facilities, oversight] = await Promise.all([
    getIssuesForGroupDal(supabase, ctx.group.id),
    getFacilitiesForOrgDal(supabase, ctx.org.id),
    getOverseeingGroupDal(supabase, ctx.group.id),
  ])

  const members = canManage ? await getAssignableMembersDal(supabase, ctx.group.id) : []

  const active = issues.filter((i) => ['open', 'acknowledged', 'in_progress'].includes(i.status))

  return (
    <div className="p-8 space-y-8">
      <PageHeader
        title="Issues"
        description={`${active.length} open issue${active.length !== 1 ? 's' : ''}`}
        info="Report maintenance, safety, equipment, or operations problems. House managers and admins can acknowledge, assign, track progress, and escalate to the overseeing group when needed."
      />
      <IssueList
        issues={issues}
        canManage={canManage}
        personId={ctx.person.id}
        facilities={facilities}
        members={members}
        hasOversight={!!oversight}
      />
    </div>
  )
}
