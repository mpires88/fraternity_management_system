'use client'

import { Home, MapPin } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { saveAddress } from '@/actions/profile/save-address.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER, Panel } from '@/components/members/member-styles'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import {
  ADDRESS_KIND_LABELS,
  type AddressFields,
  type AddressKind,
  formatAddressLines,
  isBlankAddress,
  type PersonAddresses,
  type StoredAddress,
} from '@/lib/utils/addresses'
import { formatDay as formatDayIn } from '@/lib/utils/dates'

const TILE =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground'

/**
 * Current + mailing address with dated history. `editable` is the caller's
 * decision (self or group admin); the action and RLS enforce it again.
 */
export function AddressCard({
  personId,
  addresses,
  editable,
}: {
  personId: string
  addresses: PersonAddresses
  editable: boolean
}) {
  return (
    <Panel title="Addresses">
      <div className="space-y-5">
        {addresses.residence ? (
          <ResidenceBlock residence={addresses.residence} />
        ) : (
          <AddressBlock
            personId={personId}
            kind="current"
            address={addresses.current}
            editable={editable}
          />
        )}
        <AddressBlock
          personId={personId}
          kind="mailing"
          address={addresses.mailing}
          editable={editable}
        />
        {addresses.past.length > 0 && <PastAddresses past={addresses.past} />}
      </div>
    </Panel>
  )
}

function Lines({ address }: { address: Partial<AddressFields> | null }) {
  const lines = formatAddressLines(address)
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">Not set</p>
  return (
    <p className="text-sm font-medium text-foreground whitespace-pre-line">{lines.join('\n')}</p>
  )
}

function ResidenceBlock({ residence }: { residence: NonNullable<PersonAddresses['residence']> }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className={TILE}>
        <Home size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{ADDRESS_KIND_LABELS.current.title}</p>
        <p className="text-sm font-semibold text-foreground">
          {residence.facility_name}
          {residence.room_label ? ` · Room ${residence.room_label}` : ''}
        </p>
        <Lines address={residence} />
        <p className="text-xs text-muted-foreground mt-1">From the room assignment.</p>
      </div>
    </div>
  )
}

function AddressBlock({
  personId,
  kind,
  address,
  editable,
}: {
  personId: string
  kind: AddressKind
  address: StoredAddress | null
  editable: boolean
}) {
  const [editing, setEditing] = useState(false)
  const label = ADDRESS_KIND_LABELS[kind]

  if (editing) {
    return (
      <AddressForm
        personId={personId}
        kind={kind}
        address={address}
        onDone={() => setEditing(false)}
      />
    )
  }

  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className={TILE}>
        <MapPin size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label.title}</p>
        <Lines address={address} />
        {address?.starts_on && (
          <p className="text-xs text-muted-foreground mt-1">Since {formatDay(address.starts_on)}</p>
        )}
      </div>
      {editable && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`${address ? 'Change' : 'Add'} ${label.title.toLowerCase()}`}
          className="mt-1.5 shrink-0 text-[13px] font-semibold text-brand hover:underline"
        >
          {address ? 'Change' : 'Add'}
        </button>
      )}
    </div>
  )
}

function AddressForm({
  personId,
  kind,
  address,
  onDone,
}: {
  personId: string
  kind: AddressKind
  address: StoredAddress | null
  onDone: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [form, setForm] = useState<Record<keyof AddressFields, string>>({
    street_address: address?.street_address ?? '',
    street_address_2: address?.street_address_2 ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    zip_code: address?.zip_code ?? '',
    country: address?.country ?? '',
  })
  const label = ADDRESS_KIND_LABELS[kind]
  const hasExisting = !!address && !isBlankAddress(address)

  function submit(fields: Record<keyof AddressFields, string>, moved: boolean) {
    setError('')
    startTransition(async () => {
      const result = await saveAddress({ personId, kind, ...fields, moved })
      if (!result.success) {
        setError(result.error ?? 'Could not save the address. Please try again.')
        return
      }
      router.refresh()
      onDone()
    })
  }

  const set = (key: keyof AddressFields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))
  const empty = {
    street_address: '',
    street_address_2: '',
    city: '',
    state: '',
    zip_code: '',
    country: '',
  }

  return (
    <form
      className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit(form, false)
      }}
    >
      <div>
        <p className="text-sm font-semibold text-foreground">{label.title}</p>
        <p className="text-xs text-muted-foreground">{label.hint}</p>
      </div>
      <Field label="Street" value={form.street_address} onChange={set('street_address')} />
      <Field
        label="Apartment, suite, etc."
        value={form.street_address_2}
        onChange={set('street_address_2')}
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="col-span-2">
          <Field label="City" value={form.city} onChange={set('city')} />
        </div>
        <Field label="State" value={form.state} onChange={set('state')} />
        <Field label="ZIP" value={form.zip_code} onChange={set('zip_code')} />
      </div>
      <Field label="Country" value={form.country} onChange={set('country')} />

      {error && (
        <p role="alert" className={ERROR_BANNER}>
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={isPending}
          className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
        >
          {hasExisting ? 'Fix a mistake' : 'Save'}
        </button>
        {hasExisting && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => submit(form, true)}
            className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
          >
            I moved here
          </button>
        )}
        <button
          type="button"
          onClick={onDone}
          className={`${PILL} text-muted-foreground hover:text-foreground`}
        >
          Cancel
        </button>
        {hasExisting && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => submit(empty, false)}
            className={`${PILL} ml-auto text-destructive hover:bg-destructive/10 disabled:opacity-50`}
          >
            Remove
          </button>
        )}
      </div>
      {hasExisting && (
        <p className="text-xs text-muted-foreground">
          “Fix a mistake” replaces the address. “I moved here” and “Remove” keep the old one under
          past addresses.
        </p>
      )}
    </form>
  )
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[13px] font-semibold text-foreground">{label}</span>
      <input value={value} onChange={onChange} className={FIELD_INPUT} />
    </label>
  )
}

function PastAddresses({ past }: { past: StoredAddress[] }) {
  return (
    <details className="group border-t border-border pt-4">
      <summary className="cursor-pointer text-[13px] font-semibold text-muted-foreground hover:text-foreground">
        Past addresses ({past.length})
      </summary>
      <ul className="mt-3 space-y-3">
        {past.map((a) => (
          <li key={a.id} className="text-sm">
            <p className="text-xs text-muted-foreground">
              {ADDRESS_KIND_LABELS[a.kind].title}
              {' · '}
              {a.starts_on ? formatDay(a.starts_on) : 'Unknown start'} –{' '}
              {a.ended_on ? formatDay(a.ended_on) : ''}
            </p>
            <p className="text-foreground">{formatAddressLines(a).join(', ')}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}

const formatDay = (iso: string) =>
  formatDayIn(iso, { month: 'short', day: 'numeric', year: 'numeric' })
