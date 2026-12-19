import type { DbClient } from '@/dal/types'
import { type ContractVariables, formatContractDate } from '@/lib/templates/contract'
import { tenantAddress } from '@/lib/utils/addresses'

/** Reads everything a housing contract template can reference. */
export async function resolveContractVariables(
  supabase: DbClient,
  input: {
    organization_id: string
    facility_id: string
    term_id: string
    person_id: string
    contract_date: string
    security_deposit: string
    rent_amount: string
    payment_due_date: string
    payment_amount: string
    ac_charge: string
    guest_threshold: string
  }
): Promise<ContractVariables> {
  const [orgResult, facilityResult, termResult, personResult, addressResult] = await Promise.all([
    supabase
      .from('organizations')
      .select('legal_name, name, university_id')
      .eq('id', input.organization_id)
      .single(),
    supabase
      .from('facilities')
      .select('street_address, city, state, zip_code')
      .eq('id', input.facility_id)
      .single(),
    supabase.from('terms').select('starts_on, ends_on').eq('id', input.term_id).single(),
    supabase
      .from('persons')
      .select('full_name, personal_email, phone')
      .eq('id', input.person_id)
      .single(),
    supabase
      .from('person_addresses')
      .select('kind, street_address, street_address_2, city, state, zip_code, country')
      .eq('person_id', input.person_id)
      .is('ended_on', null),
  ])

  const org = orgResult.data
  const universityName = org?.university_id
    ? ((await supabase.from('universities').select('name').eq('id', org.university_id).single())
        .data?.name ?? '')
    : ''
  const facility = facilityResult.data
  const term = termResult.data
  const person = personResult.data
  // Tenant's address on the contract: mailing (permanent) first, then current.
  const open = addressResult.data ?? []
  const tenant = tenantAddress({
    mailing: open.find((a) => a.kind === 'mailing') ?? null,
    current: open.find((a) => a.kind === 'current') ?? null,
  })

  return {
    chapter_legal_name: org?.legal_name ?? org?.name ?? '',
    facility_address: [
      facility?.street_address,
      facility?.city,
      facility?.state,
      facility?.zip_code,
    ]
      .filter(Boolean)
      .join(', '),
    contract_date: input.contract_date,
    tenant_name: person?.full_name ?? '',
    term_start: term?.starts_on ? formatContractDate(term.starts_on) : '',
    term_end: term?.ends_on ? formatContractDate(term.ends_on) : '',
    security_deposit: input.security_deposit,
    rent_amount: input.rent_amount,
    payment_due_date: input.payment_due_date,
    payment_amount: input.payment_amount,
    ac_charge: input.ac_charge,
    guest_threshold: input.guest_threshold,
    university_name: universityName,
    tenant_address: [tenant?.street_address, tenant?.street_address_2].filter(Boolean).join(', '),
    tenant_city: tenant?.city ?? '',
    tenant_state: tenant?.state ?? '',
    tenant_zip: tenant?.zip_code ?? '',
    tenant_email: person?.personal_email ?? '',
    tenant_phone: person?.phone ?? '',
  }
}
