import { FacilityCard } from '@/components/platform-admin/facility-card'
import { EmptyCard, PageHeader } from '@/components/platform-admin/pa-ui'
import { getRoomsForFacilityDal, listFacilitiesDal } from '@/dal/platform-admin'
import { createClient } from '@/lib/supabase/server'

export default async function FacilitiesPage() {
  const supabase = await createClient()
  const facilities = await listFacilitiesDal(supabase)

  const roomsByFacility = new Map(
    await Promise.all(
      facilities.map(async (f) => {
        const rooms = await getRoomsForFacilityDal(supabase, f.id)
        return [f.id, rooms] as const
      })
    )
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Houses"
        description={`${facilities.length} ${facilities.length === 1 ? 'house' : 'houses'} across every chapter. Open one to see its rooms.`}
      />

      {facilities.length === 0 ? (
        <EmptyCard title="No houses yet">
          A house shows up here once a chapter adds one on its Housing page.
        </EmptyCard>
      ) : (
        <div className="space-y-4">
          {facilities.map((facility) => (
            <FacilityCard
              key={facility.id}
              facility={facility}
              rooms={roomsByFacility.get(facility.id) ?? []}
            />
          ))}
        </div>
      )}
    </div>
  )
}
