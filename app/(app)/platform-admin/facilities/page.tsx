import { FacilityCard } from '@/components/platform-admin/facility-card'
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
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Facilities</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {facilities.length} {facilities.length === 1 ? 'facility' : 'facilities'} across all
          organizations
        </p>
      </div>

      {facilities.length === 0 ? (
        <div className="rounded-lg border border-border px-6 py-12 text-center">
          <p className="text-muted-foreground">No facilities have been configured yet.</p>
        </div>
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
