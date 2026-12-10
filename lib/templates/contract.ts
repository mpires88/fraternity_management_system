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

export function formatContractDate(dateStr: string): string {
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
