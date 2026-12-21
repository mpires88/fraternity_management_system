import { notFound, redirect } from 'next/navigation'
import { SubgroupList } from '@/components/subgroups/subgroup-list'
import { getGroupContext } from '@/dal/group-context'
import { getSubgroupsByOrg } from '@/dal/subgroups'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function SubgroupsPage({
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

  const canManage = perms.access_level === 'full'
  // Archived subgroups are kept for admins to bring back; members do not see them.
  const subgroups = (await getSubgroupsByOrg(supabase, ctx.group.id)).filter(
    (s) => canManage || !s.archived_at
  )

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <SubgroupList
        subgroups={subgroups}
        base={`/${orgCode}/${groupSlug}`}
        canManage={canManage}
        terminology={ctx.group.terminology}
      />
    </div>
  )
}
