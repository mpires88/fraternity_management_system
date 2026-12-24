import { notFound, redirect } from 'next/navigation'
import { AwardsPage } from '@/components/awards/awards-page'
import { canGiveAwardsDal, getAwardOfficesDal, getAwardsDal, getAwardTypesDal } from '@/dal/awards'
import { getGroupContext } from '@/dal/group-context'
import { getGroupPersonNamesDal } from '@/dal/members'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { dateInTimeZone } from '@/lib/utils/dates'
import { resolvePermissionsFromContext } from '@/lib/utils/resolve-permissions'

/** The group's awards, by year. Everyone in the group reads; some may give. */
export default async function AwardsRoute({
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
  const isAdmin = resolvePermissionsFromContext(ctx).access_level === 'full'

  const [awards, types, canGive] = await Promise.all([
    getAwardsDal(supabase, ctx.group.id),
    getAwardTypesDal(supabase, ctx.group.id),
    canGiveAwardsDal(supabase, ctx.group.id),
  ])
  const [people, offices] = await Promise.all([
    canGive ? getGroupPersonNamesDal(supabase, ctx.group.id) : [],
    isAdmin ? getAwardOfficesDal(supabase, ctx.group.id) : [],
  ])
  // one line per person, whatever number of roles they hold
  const unique = [...new Map(people.map((p) => [p.id, p])).values()].sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  )

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <AwardsPage
        base={`/${orgCode}/${groupSlug}`}
        groupName={ctx.group.name}
        awards={awards}
        types={types}
        people={unique}
        offices={offices}
        canGive={canGive}
        isAdmin={isAdmin}
        thisYear={Number(dateInTimeZone().slice(0, 4))}
      />
    </div>
  )
}
