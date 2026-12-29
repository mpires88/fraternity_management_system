import { notFound, redirect } from 'next/navigation'
import { ContractsPanel } from '@/components/housing/contracts-panel'
import { OccupancyView } from '@/components/housing/occupancy-view'
import { SegmentedLinks } from '@/components/ui/segmented-links'
import { getGroupContext } from '@/dal/group-context'
import { getAssignableMembersDal, getHousingTermsDal, getOccupancyDal } from '@/dal/housing'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canManageFromContext } from '@/lib/utils/resolve-permissions'

export default async function HousingPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; group: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { code: orgCode, group: groupSlug } = await params
  const query = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const ctx = await getGroupContext(supabase, { orgCode, groupSlug }, user.id)
  if (!ctx) notFound()

  const canManage = canManageFromContext(ctx, 'houseManager')

  const allTerms = await getHousingTermsDal(supabase, ctx.group.id)
  const terms = allTerms.map((t) => ({ id: t.id, name: t.name }))
  const activeTerm = allTerms.find((t) => t.status === 'active')

  const requestedTermId = typeof query.term === 'string' ? query.term : null
  const selectedTermId =
    (requestedTermId && terms.some((t) => t.id === requestedTermId) ? requestedTermId : null) ??
    activeTerm?.id ??
    terms[0]?.id
  const selectedTerm = terms.find((t) => t.id === selectedTermId)

  let facilities: Awaited<ReturnType<typeof getOccupancyDal>> = []
  let members: Array<{ id: string; name: string }> = []

  if (selectedTermId) {
    facilities = await getOccupancyDal(supabase, ctx.org.id, selectedTermId)
    if (canManage) {
      members = await getAssignableMembersDal(supabase, ctx.group.id)
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto space-y-8">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Housing
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {selectedTerm
            ? `Who lives in which room for ${selectedTerm.name}.`
            : 'No terms have been set up yet.'}
        </p>
      </div>
      <SegmentedLinks
        label="Housing pages"
        items={[
          { href: `/${orgCode}/${groupSlug}/housing`, label: 'Rooms', active: true },
          { href: `/${orgCode}/${groupSlug}/housing/chores`, label: 'Chores', active: false },
        ]}
      />
      <OccupancyView
        facilities={facilities}
        canManage={canManage}
        members={members}
        terms={terms}
        selectedTermId={selectedTermId ?? null}
        activeTermId={activeTerm?.id ?? null}
      />
      {canManage && facilities.length > 0 && (
        <ContractsPanel
          facilities={facilities.map((f) => ({
            id: f.id,
            name: f.name,
            address: f.street_address,
          }))}
          terms={terms}
          activeTermId={activeTerm?.id ?? null}
        />
      )}
    </div>
  )
}
