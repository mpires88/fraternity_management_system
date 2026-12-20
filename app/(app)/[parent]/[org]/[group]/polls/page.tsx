import { notFound, redirect } from 'next/navigation'
import { PollsView } from '@/components/polls/polls-view'
import { getGroupContext } from '@/dal/group-context'
import { getGroupPersonNamesDal } from '@/dal/members'
import { getPollsForGroup } from '@/dal/polls'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { publicGroupNameFromContext } from '@/lib/utils/group-names'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function PollsPage({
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
  const isAdmin = perms.access_level === 'full'

  const polls = await getPollsForGroup(supabase, ctx.group.id)

  let members: { id: string; full_name: string }[] = []
  if (isAdmin) members = await getGroupPersonNamesDal(supabase, ctx.group.id)

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <PollsView
        polls={polls}
        isAdmin={isAdmin}
        members={members}
        groupName={publicGroupNameFromContext(ctx)}
      />
    </div>
  )
}
