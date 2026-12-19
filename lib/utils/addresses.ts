/**
 * Person addresses (table `person_addresses`): a member keeps one open address
 * per kind, older ones as dated history. For a house resident the current
 * address is the house itself, taken from the active room assignment.
 */

export const ADDRESS_KINDS = ['current', 'mailing'] as const
export type AddressKind = (typeof ADDRESS_KINDS)[number]

export const ADDRESS_KIND_LABELS: Record<AddressKind, { title: string; hint: string }> = {
  current: { title: 'Current address', hint: 'Where you live right now.' },
  mailing: {
    title: 'Mailing address',
    hint: "Where mail reaches you long-term, e.g. a parent's home.",
  },
}

export type AddressFields = {
  street_address: string | null
  street_address_2: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  country: string | null
}

export type StoredAddress = AddressFields & {
  id: string
  kind: AddressKind
  starts_on: string | null
  ended_on: string | null
}

export type Residence = AddressFields & {
  facility_name: string
  room_label: string | null
}

export type PersonAddresses = {
  current: StoredAddress | null
  mailing: StoredAddress | null
  /** Ended addresses, newest first. */
  past: StoredAddress[]
  /** Set when an active room assignment puts the person in a house. */
  residence: Residence | null
}

const FIELD_KEYS: (keyof AddressFields)[] = [
  'street_address',
  'street_address_2',
  'city',
  'state',
  'zip_code',
  'country',
]

export function isBlankAddress(a: Partial<AddressFields> | null | undefined): boolean {
  if (!a) return true
  return FIELD_KEYS.every((k) => !a[k]?.trim())
}

/** Display lines: street, line 2, "City, ST 02139", country. Blank parts dropped. */
export function formatAddressLines(a: Partial<AddressFields> | null | undefined): string[] {
  if (!a) return []
  const clean = (v: string | null | undefined) => v?.trim() || null
  const cityState = [clean(a.city), clean(a.state)].filter(Boolean).join(', ')
  const locality = [cityState || null, clean(a.zip_code)].filter(Boolean).join(' ')
  return [
    clean(a.street_address),
    clean(a.street_address_2),
    locality || null,
    clean(a.country),
  ].filter((l): l is string => !!l)
}

/** Splits a person's rows into the open address per kind and dated history. */
export function groupAddresses(
  rows: StoredAddress[],
  residence: Residence | null = null
): PersonAddresses {
  const open = (kind: AddressKind) => rows.find((r) => r.kind === kind && !r.ended_on) ?? null
  const past = rows
    .filter((r) => r.ended_on)
    .sort((a, b) => (b.ended_on ?? '').localeCompare(a.ended_on ?? ''))
  return { current: open('current'), mailing: open('mailing'), past, residence }
}

type AssignmentLike = { starts_on: string; ends_on: string | null }

/** The room assignment in force on `today` (YYYY-MM-DD), latest start wins. */
export function activeAssignment<T extends AssignmentLike>(rows: T[], today: string): T | null {
  return (
    rows
      .filter((r) => r.starts_on <= today && (!r.ends_on || r.ends_on >= today))
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ?? null
  )
}

/** Address for a housing contract's tenant fields: mailing first, then current. */
export function tenantAddress(addresses: {
  current: AddressFields | null
  mailing: AddressFields | null
}): AddressFields | null {
  if (!isBlankAddress(addresses.mailing)) return addresses.mailing
  if (!isBlankAddress(addresses.current)) return addresses.current
  return null
}
