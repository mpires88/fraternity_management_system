import type { DbClient, MutationResult } from '@/dal/types'
import { dateInTimeZone } from '@/lib/utils/dates'

export type ResidentContractStatus = {
  package_id: string
  document_id: string
  person_id: string
  person_name: string
  room_name: string
  signing_status: string
  resident_signed: boolean
  resident_status: string | null
  signed_at: string | null
  manager_signed: boolean
}

export type ContractPacketRollup = {
  facility_name: string
  term_name: string
  created_at: string
  total: number
  fully_signed_count: number
  residents: ResidentContractStatus[]
}

/**
 * All active (non-canceled) per-resident contract packages for a
 * facility+term, rolled up for the panel. Packages are found by their
 * facility_id/term_id context columns — never by title matching.
 */
export async function getContractPacketsDal(
  supabase: DbClient,
  groupId: string,
  facilityId: string,
  termId: string
): Promise<ContractPacketRollup | null> {
  const { data: pkgs, error: pkgErr } = await supabase
    .from('document_packages')
    .select('id, document_id, signing_status, created_at')
    .eq('group_id', groupId)
    .eq('facility_id', facilityId)
    .eq('term_id', termId)
    .neq('signing_status', 'canceled')
    .order('created_at', { ascending: true })
  if (pkgErr) throw new Error(`Failed to load contract packages: ${pkgErr.message}`)

  if (!pkgs || pkgs.length === 0) return null

  const packageIds = pkgs.map((p) => p.id)
  const { data: sigs, error: sigErr } = await supabase
    .from('document_signatures')
    .select(
      'package_id, signer_person_id, signer_role, status, signed_at, persons!document_signatures_signer_person_id_fkey(full_name)'
    )
    .in('package_id', packageIds)
  if (sigErr) throw new Error(`Failed to load signatures: ${sigErr.message}`)

  const [{ data: facility }, { data: term }, { data: rooms }] = await Promise.all([
    supabase.from('facilities').select('name').eq('id', facilityId).maybeSingle(),
    supabase.from('terms').select('name').eq('id', termId).maybeSingle(),
    supabase.from('rooms').select('id, name').eq('facility_id', facilityId),
  ])

  const roomIds = (rooms ?? []).map((r) => r.id)
  const roomNames = new Map((rooms ?? []).map((r) => [r.id, r.name]))
  const { data: assignments } = roomIds.length
    ? await supabase
        .from('room_assignments')
        .select('member_id, room_id')
        .in('room_id', roomIds)
        .eq('term_id', termId)
        .or(`ends_on.is.null,ends_on.gte.${dateInTimeZone()}`)
    : { data: [] }

  const roomByPerson = new Map<string, string>()
  for (const a of assignments ?? []) {
    roomByPerson.set(a.member_id, roomNames.get(a.room_id) ?? 'Unknown')
  }

  const residents: ResidentContractStatus[] = []
  for (const pkg of pkgs) {
    const pkgSigs = (sigs ?? []).filter((s) => s.package_id === pkg.id)
    const residentSig = pkgSigs.find((s) => s.signer_role === 'resident')
    const managerSig = pkgSigs.find((s) => s.signer_role === 'manager')
    if (!residentSig) continue
    const person = residentSig.persons as unknown as { full_name: string } | null
    residents.push({
      package_id: pkg.id,
      document_id: pkg.document_id,
      person_id: residentSig.signer_person_id,
      person_name: person?.full_name ?? 'Unknown',
      room_name: roomByPerson.get(residentSig.signer_person_id) ?? 'Unassigned',
      signing_status: pkg.signing_status,
      resident_signed: residentSig.status === 'signed',
      resident_status: residentSig.status,
      signed_at: residentSig.signed_at,
      manager_signed: managerSig?.status === 'signed',
    })
  }

  residents.sort((a, b) => a.person_name.localeCompare(b.person_name))

  return {
    facility_name: facility?.name ?? '',
    term_name: term?.name ?? '',
    created_at: pkgs[0].created_at,
    total: residents.length,
    fully_signed_count: residents.filter((r) => r.signing_status === 'fully_signed').length,
    residents,
  }
}

/** Current residents of a facility for a term — includes assignments with a
 * planned future end date (summer boarders). */
export async function getResidentsForFacilityTermDal(
  supabase: DbClient,
  facilityId: string,
  termId: string
): Promise<
  Array<{ person_id: string; person_name: string; room_name: string; email: string | null }>
> {
  const { data: rooms, error: roomErr } = await supabase
    .from('rooms')
    .select('id, name')
    .eq('facility_id', facilityId)
  if (roomErr) throw new Error(`Failed to load rooms: ${roomErr.message}`)

  if (!rooms || rooms.length === 0) return []

  const roomIds = rooms.map((r) => r.id)
  const roomNames = new Map(rooms.map((r) => [r.id, r.name]))

  const { data: assignments, error: aErr } = await supabase
    .from('room_assignments')
    .select(
      'member_id, room_id, persons!room_assignments_member_id_fkey(full_name, personal_email)'
    )
    .in('room_id', roomIds)
    .eq('term_id', termId)
    .or(`ends_on.is.null,ends_on.gte.${dateInTimeZone()}`)
  if (aErr) throw new Error(`Failed to load residents: ${aErr.message}`)

  const seen = new Set<string>()
  const out: Array<{
    person_id: string
    person_name: string
    room_name: string
    email: string | null
  }> = []
  for (const a of assignments ?? []) {
    if (seen.has(a.member_id)) continue
    seen.add(a.member_id)
    const person = a.persons as unknown as {
      full_name: string
      personal_email: string | null
    } | null
    out.push({
      person_id: a.member_id,
      person_name: person?.full_name ?? 'Unknown',
      room_name: roomNames.get(a.room_id) ?? 'Unknown',
      email: person?.personal_email ?? null,
    })
  }
  return out
}

/** Person ids that already have an active (non-canceled) contract package
 * for this facility+term — used to make packet creation idempotent. */
export async function getContractedPersonIdsDal(
  supabase: DbClient,
  groupId: string,
  facilityId: string,
  termId: string
): Promise<Set<string>> {
  const { data: pkgs } = await supabase
    .from('document_packages')
    .select('id')
    .eq('group_id', groupId)
    .eq('facility_id', facilityId)
    .eq('term_id', termId)
    .neq('signing_status', 'canceled')

  const ids = (pkgs ?? []).map((p) => p.id)
  if (ids.length === 0) return new Set()

  const { data: sigs } = await supabase
    .from('document_signatures')
    .select('signer_person_id, signer_role')
    .in('package_id', ids)
    .eq('signer_role', 'resident')

  return new Set((sigs ?? []).map((s) => s.signer_person_id))
}

export async function createContractPacketDal(
  supabase: DbClient,
  input: {
    group_id: string
    document_id: string
    facility_id: string
    term_id: string
    manager_person_id: string
    resident: { person_id: string; email: string | null; name: string }
    consent_text: string
  }
): Promise<MutationResult<string>> {
  const { data: pkg, error: pkgErr } = await supabase
    .from('document_packages')
    .insert({
      document_id: input.document_id,
      group_id: input.group_id,
      facility_id: input.facility_id,
      term_id: input.term_id,
      signing_order: 'parallel',
      created_by: input.manager_person_id,
    })
    .select('id')
    .single()

  if (pkgErr || !pkg)
    return { success: false, error: pkgErr?.message ?? 'Failed to create package' }

  const { error: sigErr } = await supabase.from('document_signatures').insert([
    {
      package_id: pkg.id,
      signer_person_id: input.resident.person_id,
      signer_email: input.resident.email,
      signer_name: input.resident.name,
      signer_role: 'resident',
      sign_order: 0,
      consent_text: input.consent_text,
    },
    {
      package_id: pkg.id,
      signer_person_id: input.manager_person_id,
      signer_email: null,
      signer_name: null,
      signer_role: 'manager',
      sign_order: 1,
      consent_text: input.consent_text,
    },
  ])
  if (sigErr) {
    // Don't leave an orphan draft package behind (draft deletes are allowed)
    await supabase.from('document_packages').delete().eq('id', pkg.id)
    return { success: false, error: sigErr.message }
  }

  return { success: true, data: pkg.id }
}

export async function findHouseResidentsSubgroupDal(
  supabase: DbClient,
  groupId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('subgroups')
    .select('id')
    .eq('group_id', groupId)
    .eq('subgroup_type', 'house_residents')
    .limit(1)
    .maybeSingle()

  return data?.id ?? null
}

/** The facility must belong to the group's own organization. */
export async function facilityBelongsToGroupOrgDal(
  supabase: DbClient,
  groupId: string,
  facilityId: string
): Promise<boolean> {
  const { data: group } = await supabase
    .from('groups')
    .select('organization_id')
    .eq('id', groupId)
    .single()
  if (!group) return false
  const { data } = await supabase
    .from('facilities')
    .select('id')
    .eq('id', facilityId)
    .eq('organization_id', group.organization_id)
    .maybeSingle()
  return !!data
}

/** The organization a group belongs to. */
export async function getGroupOrganizationIdDal(
  supabase: DbClient,
  groupId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('groups')
    .select('organization_id')
    .eq('id', groupId)
    .maybeSingle()
  return data?.organization_id ?? null
}

export async function getFacilitiesForOrganizationDal(
  supabase: DbClient,
  organizationId: string
): Promise<{ id: string; name: string; street_address: string | null }[]> {
  const { data } = await supabase
    .from('facilities')
    .select('id, name, street_address')
    .eq('organization_id', organizationId)
    .order('name')
  return data ?? []
}

/** Display names for a contract packet's facility and term. */
export async function getFacilityAndTermNamesDal(
  supabase: DbClient,
  facilityId: string,
  termId: string
): Promise<{ facilityName: string | null; termName: string | null }> {
  const [{ data: facility }, { data: term }] = await Promise.all([
    supabase.from('facilities').select('name').eq('id', facilityId).maybeSingle(),
    supabase.from('terms').select('name').eq('id', termId).maybeSingle(),
  ])
  return { facilityName: facility?.name ?? null, termName: term?.name ?? null }
}
