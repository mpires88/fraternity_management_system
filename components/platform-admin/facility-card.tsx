'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { FacilityRow, RoomRow } from '@/dal/platform-admin'

type Props = {
  facility: FacilityRow
  rooms: RoomRow[]
}

const ROOM_TYPE_LABELS: Record<string, string> = {
  SLEEP: 'Bedroom',
  BATH: 'Bathroom',
  LOUNGE: 'Lounge',
  STUDY: 'Study',
  KITCHEN: 'Kitchen',
  STORAGE: 'Storage',
  UTILITY: 'Utility',
  OFFICE: 'Office',
}

function formatAddress(f: FacilityRow): string | null {
  const parts = [f.street_address, f.city, f.state].filter(Boolean)
  if (parts.length === 0) return null
  const line = f.city && f.state ? `${f.street_address}, ${f.city}, ${f.state}` : parts.join(', ')
  return f.zip_code ? `${line} ${f.zip_code}` : line
}

function groupByFloor(rooms: RoomRow[]): Map<string, RoomRow[]> {
  const map = new Map<string, RoomRow[]>()
  for (const room of rooms) {
    const floor = room.floor ?? 'Unknown'
    const list = map.get(floor) ?? []
    list.push(room)
    map.set(floor, list)
  }
  return map
}

export function FacilityCard({ facility, rooms }: Props) {
  const [expanded, setExpanded] = useState(false)
  const address = formatAddress(facility)
  const activeRooms = rooms.filter((r) => r.is_active !== false)
  const bedrooms = activeRooms.filter((r) => r.type === 'SLEEP' || r.floor_plan_use === 'SLEEP')
  const totalBeds = activeRooms.reduce((sum, r) => sum + (r.beds ?? 0), 0)
  const floorGroups = groupByFloor(activeRooms)

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-4 px-5 py-4 text-left hover:bg-muted/30 transition-colors"
      >
        <span className="mt-0.5 text-muted-foreground">
          {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">{facility.name}</h2>
            {!facility.is_active && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                Inactive
              </span>
            )}
          </div>
          {address && <p className="text-sm text-muted-foreground mt-0.5">{address}</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-xs text-muted-foreground">
            {facility.capacity != null && <span>Capacity: {facility.capacity}</span>}
            {facility.floors != null && <span>Floors: {facility.floors}</span>}
            <span>Rooms: {activeRooms.length}</span>
            {bedrooms.length > 0 && <span>Bedrooms: {bedrooms.length}</span>}
            {totalBeds > 0 && <span>Beds: {totalBeds}</span>}
            {facility.organizations?.name && <span>Org: {facility.organizations.name}</span>}
            {facility.groups?.name && <span>Managed by: {facility.groups.name}</span>}
            {facility.acquired_date && <span>Acquired: {facility.acquired_date}</span>}
            {facility.vacated_date && <span>Vacated: {facility.vacated_date}</span>}
          </div>
          {facility.notes && (
            <p className="text-xs text-muted-foreground mt-1 italic">{facility.notes}</p>
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border">
          {activeRooms.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground text-center">
              No rooms configured for this facility.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {[...floorGroups.entries()].map(([floor, floorRooms]) => (
                <div key={floor}>
                  <div className="px-5 py-2 bg-muted/40">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {floor}
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/20">
                        <tr>
                          <th className="text-left px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Room
                          </th>
                          <th className="text-left px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Nickname
                          </th>
                          <th className="text-left px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Type
                          </th>
                          <th className="text-right px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Cap
                          </th>
                          <th className="text-right px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Beds
                          </th>
                          <th className="text-right px-4 py-1.5 font-medium text-muted-foreground text-xs">
                            Sq Ft
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {floorRooms.map((room) => (
                          <tr key={room.id} className="hover:bg-muted/20 transition-colors">
                            <td className="px-4 py-1.5 font-medium text-foreground tabular-nums">
                              {room.room_number ?? room.name}
                            </td>
                            <td className="px-4 py-1.5 text-muted-foreground">
                              {room.nickname ?? '—'}
                            </td>
                            <td className="px-4 py-1.5 text-muted-foreground">
                              {ROOM_TYPE_LABELS[room.type ?? ''] ??
                                ROOM_TYPE_LABELS[room.floor_plan_use ?? ''] ??
                                room.type ??
                                '—'}
                            </td>
                            <td className="px-4 py-1.5 text-right text-muted-foreground tabular-nums">
                              {room.capacity ?? '—'}
                            </td>
                            <td className="px-4 py-1.5 text-right text-muted-foreground tabular-nums">
                              {room.beds ?? '—'}
                            </td>
                            <td className="px-4 py-1.5 text-right text-muted-foreground tabular-nums">
                              {room.square_footage ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
