import { notFound, redirect } from 'next/navigation'
import type { RoleOption } from '@/components/members/invite-member-dialog'
import { NoRosterAccess } from '@/components/members/member-styles'
import { MembersTable } from '@/components/members/members-table'
import { getGroupContext } from '@/dal/group-context'
import { listJoinRequestsDal } from '@/dal/join-requests'
import { getRoleTypeOptionsDal } from '@/dal/lookups'
import { getMemberLoginStatesDal, getMembersByOrg } from '@/dal/members'
import { getSendableEmailsDal } from '@/dal/platform-settings'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function MembersPage({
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
  const perms = resolvePermissionsFromContext(ctx)

  if (!perms.can_view_roster) return <NoRosterAccess />

  const isAdmin = perms.access_level === 'full'
  const [members, roleTypes, logins, requests, sendable] = await Promise.all([
    getMembersByOrg(supabase, ctx.group.id),
    getRoleTypeOptionsDal(supabase, ctx.group.id),
    isAdmin ? getMemberLoginStatesDal(supabase, ctx.group.id) : Promise.resolve([]),
    isAdmin ? listJoinRequestsDal(supabase, ctx.group.id) : Promise.resolve([]),
    isAdmin ? getSendableEmailsDal(supabase) : null,
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <MembersTable
        members={members}
        base={`/${orgCode}/${groupSlug}`}
        canInvite={isAdmin}
        logins={logins}
        canEmailInvites={sendable?.invite_emails === true}
        joinRequests={requests.filter((r) => r.status === 'pending').length}
        roleTypes={(roleTypes ?? []) as RoleOption[]}
      />
    </div>
  )
}
