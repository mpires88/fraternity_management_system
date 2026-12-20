import { notFound, redirect } from 'next/navigation'
import type { RoleOption } from '@/components/members/invite-member-dialog'
import { NoRosterAccess } from '@/components/members/member-styles'
import { MembersTable } from '@/components/members/members-table'
import { getGroupContext } from '@/dal/group-context'
import { getRoleTypeOptionsDal } from '@/dal/lookups'
import { getMembersByOrg } from '@/dal/members'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function MembersPage({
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
  const perms = resolvePermissionsFromContext(ctx)

  if (!perms.can_view_roster) return <NoRosterAccess />

  const [members, roleTypes] = await Promise.all([
    getMembersByOrg(supabase, ctx.group.id),
    getRoleTypeOptionsDal(supabase, ctx.group.id),
  ])

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <MembersTable
        members={members}
        base={`/${parentSlug}/${orgSlug}/${groupSlug}`}
        canInvite={perms.access_level === 'full'}
        roleTypes={(roleTypes ?? []) as RoleOption[]}
      />
    </div>
  )
}
