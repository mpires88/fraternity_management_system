import { notFound, redirect } from 'next/navigation'
import { ManageChores } from '@/components/chores/manage-chores'
import { MyChores } from '@/components/chores/my-chores'
import { SegmentedLinks } from '@/components/ui/segmented-links'
import {
  fillChoreTurnsDal,
  getChoreSettingsDal,
  getChoreTallyDal,
  listChoresDal,
  listChoreTurnsDal,
  listOpenChoreSwapsDal,
  listUpForGrabsDal,
  settleChoreTurnsDal,
} from '@/dal/chores'
import { getGroupContext } from '@/dal/group-context'
import { getAssignableMembersDal, getHousingTermsDal } from '@/dal/housing'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'

export default async function ChoresPage({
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

  const groupId = ctx.group.id
  const canManage = canManageFromContext(ctx, 'houseManager')
  const base = `/${orgCode}/${groupSlug}/housing`

  // Nothing runs on a clock: misses that have come due are recorded now.
  await settleChoreTurnsDal(supabase, groupId)
  // ...and repeating chores are filled in two weeks ahead.
  await fillChoreTurnsDal(supabase, groupId)

  const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 3600_000).toISOString()
  const [settings, chores, turns, grabs, swaps, terms, members] = await Promise.all([
    getChoreSettingsDal(supabase, groupId),
    listChoresDal(supabase, groupId),
    listChoreTurnsDal(supabase, groupId, twoWeeksAgo),
    listUpForGrabsDal(supabase, groupId),
    listOpenChoreSwapsDal(supabase, groupId),
    getHousingTermsDal(supabase, groupId),
    canManage ? getAssignableMembersDal(supabase, groupId) : Promise.resolve([]),
  ])
  const activeTerm = terms.find((t) => t.status === 'active')
  const tally = await getChoreTallyDal(supabase, groupId, activeTerm?.id ?? null)

  const myId = ctx.person.id
  const mine = turns.filter((t) => t.person_id === myId)

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Chores
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {activeTerm ? `House chores for ${activeTerm.name}.` : 'House chores.'}
          </p>
        </div>
        <SegmentedLinks
          label="Housing pages"
          items={[
            { href: base, label: 'Rooms', active: false },
            { href: `${base}/chores`, label: 'Chores', active: true },
          ]}
        />
      </div>

      <MyChores
        turns={mine}
        grabs={grabs}
        swaps={swaps}
        settings={settings}
        tally={tally.find((row) => row.person_id === myId) ?? null}
      />

      {canManage && (
        <ManageChores
          turns={turns}
          chores={chores}
          settings={settings}
          tally={tally}
          members={members}
          swaps={swaps}
        />
      )}
    </div>
  )
}
