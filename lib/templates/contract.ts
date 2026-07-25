import type { DbClient } from '@/dal/types'

export type ContractVariables = {
  chapter_legal_name: string
  facility_address: string
  contract_date: string
  tenant_name: string
  term_start: string
  term_end: string
  security_deposit: string
  rent_amount: string
  payment_due_date: string
  payment_amount: string
  ac_charge: string
  guest_threshold: string
  university_name: string
  tenant_address: string
  tenant_city: string
  tenant_state: string
  tenant_zip: string
  tenant_email: string
  tenant_phone: string
}

export function renderTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return variables[key] ?? match
  })
}

/** Placeholders left literal after rendering — a contract must not ship
 * with {{tokens}} in it. */
export function findUnresolvedTokens(rendered: string): string[] {
  return [...new Set([...rendered.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))]
}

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
  const [orgResult, facilityResult, termResult, personResult, sensitiveResult] = await Promise.all([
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
      .from('person_sensitive_details')
      .select('street_address, city, state, zip_code')
      .eq('person_id', input.person_id)
      .maybeSingle(),
  ])

  const org = orgResult.data
  const universityName = org?.university_id
    ? ((await supabase.from('universities').select('name').eq('id', org.university_id).single())
        .data?.name ?? '')
    : ''
  const facility = facilityResult.data
  const term = termResult.data
  const person = personResult.data
  const sensitive = sensitiveResult.data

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
    term_start: term?.starts_on ? formatDate(term.starts_on) : '',
    term_end: term?.ends_on ? formatDate(term.ends_on) : '',
    security_deposit: input.security_deposit,
    rent_amount: input.rent_amount,
    payment_due_date: input.payment_due_date,
    payment_amount: input.payment_amount,
    ac_charge: input.ac_charge,
    guest_threshold: input.guest_threshold,
    university_name: universityName,
    tenant_address: sensitive?.street_address ?? '',
    tenant_city: sensitive?.city ?? '',
    tenant_state: sensitive?.state ?? '',
    tenant_zip: sensitive?.zip_code ?? '',
    tenant_email: person?.personal_email ?? '',
    tenant_phone: person?.phone ?? '',
  }
}

function formatDate(dateStr: string): string {
  // Parse the date parts locally — new Date('YYYY-MM-DD') is UTC midnight
  // and prints one day early in US timezones, which in a lease is a real
  // off-by-one on the term dates
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, (m ?? 1) - 1, d ?? 1)
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
