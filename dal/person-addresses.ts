import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  activeAssignment,
  groupAddresses,
  type PersonAddresses,
  type Residence,
  type StoredAddress,
} from '@/lib/utils/addresses'
import type { SaveAddressInput } from '@/lib/validations/address'

const ADDRESS_COLUMNS =
  'id, kind, street_address, street_address_2, city, state, zip_code, country, starts_on, ended_on'

type AssignmentRow = {
  starts_on: string
  ends_on: string | null
  rooms: {
    name: string
    room_number: string | null
    facilities: {
      name: string
      street_address: string | null
      city: string | null
      state: string | null
      zip_code: string | null
    } | null
  } | null
}

/**
 * A person's addresses (RLS: the person + admins of their groups; anyone else
 * gets empty lists) and, if a room assignment is active on `today`, the house
 * they live in.
 */
export async function getPersonAddressesDal(
  supabase: DbClient,
  personId: string,
  today: string
): Promise<PersonAddresses> {
  const [{ data: rows }, { data: assignments }] = await Promise.all([
    supabase
      .from('person_addresses')
      .select(ADDRESS_COLUMNS)
      .eq('person_id', personId)
      .order('created_at', { ascending: false }),
    supabase
      .from('room_assignments')
      .select(
        'starts_on, ends_on, rooms(name, room_number, facilities(name, street_address, city, state, zip_code))'
      )
      .eq('member_id', personId),
  ])

  const active = activeAssignment((assignments ?? []) as unknown as AssignmentRow[], today)
  const facility = active?.rooms?.facilities
  const residence: Residence | null =
    active && facility
      ? {
          facility_name: facility.name,
          room_label: active.rooms?.room_number || active.rooms?.name || null,
          street_address: facility.street_address,
          street_address_2: null,
          city: facility.city,
          state: facility.state,
          zip_code: facility.zip_code,
          country: null,
        }
      : null

  return groupAddresses((rows ?? []) as StoredAddress[], residence)
}

/**
 * Saves one kind of address through `save_person_address` (one transaction,
 * caller's RLS). Returns the open address id, or null when it was cleared.
 */
export async function savePersonAddressDal(
  supabase: DbClient,
  input: SaveAddressInput,
  today: string
): Promise<string | null> {
  const { data, error } = await supabase.rpc('save_person_address', {
    p_person_id: input.personId,
    p_kind: input.kind,
    p_street_address: input.street_address ?? '',
    p_street_address_2: input.street_address_2 ?? '',
    p_city: input.city ?? '',
    p_state: input.state ?? '',
    p_zip_code: input.zip_code ?? '',
    p_country: input.country ?? '',
    p_moved: input.moved,
    p_today: today,
  })
  if (error) {
    throw new UserFacingError(
      error.code === '42501' ? 'You cannot change this address' : 'Address not saved'
    )
  }
  return (data as string | null) ?? null
}
