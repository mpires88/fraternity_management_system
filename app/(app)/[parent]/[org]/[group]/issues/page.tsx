import { notFound, redirect } from 'next/navigation'
import { IssueList } from '@/components/issues/issue-list'
import { getGroupContext } from '@/dal/group-context'
import { getAssignableMembersDal } from '@/dal/housing'
import {
  getFacilitiesForOrgDal,
  getIssuesForGroupDal,
  getOverseeingGroupDal,
  getPersonContactsDal,
  getRoomsForFacilityDal,
} from '@/dal/issues'
import { getFullAccessPersonIdsDal } from '@/dal/members'
import { getHouseManagerPersonIdsDal } from '@/dal/positions'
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

  const [issues, facilities, oversight, houseManagerIds] = await Promise.all([
    getIssuesForGroupDal(supabase, ctx.group.id),
    getFacilitiesForOrgDal(supabase, ctx.org.id),
    getOverseeingGroupDal(supabase, ctx.group.id),
    getHouseManagerPersonIdsDal(supabase, ctx.group.id),
  ])

  // Who to call in an emergency: the house manager(s), or the group's admins
  // when nobody holds that position.
  const emergencyContacts = await getPersonContactsDal(
    supabase,
    houseManagerIds.length > 0
      ? houseManagerIds
      : await getFullAccessPersonIdsDal(supabase, ctx.group.id)
  )

  const rooms = (
    await Promise.all(
      facilities.map(async (f) =>
        (await getRoomsForFacilityDal(supabase, f.id)).map((r) => ({ ...r, facility_id: f.id }))
      )
    )
  ).flat()

  const members = canManage ? await getAssignableMembersDal(supabase, ctx.group.id) : []

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <IssueList
        issues={issues}
        canManage={canManage}
        personId={ctx.person.id}
        facilities={facilities}
        rooms={rooms}
        emergencyContacts={emergencyContacts}
        members={members}
        hasOversight={!!oversight}
      />
    </div>
  )
}
