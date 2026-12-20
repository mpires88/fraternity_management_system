import { notFound, redirect } from 'next/navigation'
import { SubgroupList } from '@/components/subgroups/subgroup-list'
import { getGroupContext } from '@/dal/group-context'
import { getSubgroupsByOrg } from '@/dal/subgroups'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

export default async function SubgroupsPage({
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

  const subgroups = await getSubgroupsByOrg(supabase, ctx.group.id)

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <SubgroupList
        subgroups={subgroups}
        base={`/${parentSlug}/${orgSlug}/${groupSlug}`}
        canManage={perms.access_level === 'full'}
        terminology={ctx.group.terminology}
      />
    </div>
  )
}
