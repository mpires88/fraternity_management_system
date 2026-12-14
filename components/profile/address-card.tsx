'use client'

import { Home, MapPin } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { saveAddress } from '@/actions/profile/save-address.action'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ADDRESS_KIND_LABELS,
  type AddressFields,
  type AddressKind,
  formatAddressLines,
  isBlankAddress,
  type PersonAddresses,
  type StoredAddress,
} from '@/lib/utils/addresses'

const INPUT =
  'w-full px-3 py-2 border border-input rounded-lg text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent'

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
    <Card>
      <CardHeader>
        <CardTitle>Addresses</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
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
      </CardContent>
    </Card>
  )
}

function Lines({ address }: { address: Partial<AddressFields> | null }) {
  const lines = formatAddressLines(address)
  if (lines.length === 0) return <p className="text-sm text-muted-foreground italic">Not set</p>
  return <p className="text-sm text-foreground whitespace-pre-line">{lines.join('\n')}</p>
}

function ResidenceBlock({ residence }: { residence: NonNullable<PersonAddresses['residence']> }) {
  return (
    <div className="flex items-start gap-2.5">
      <Home size={15} className="text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{ADDRESS_KIND_LABELS.current.title}</p>
        <p className="text-sm font-medium text-foreground">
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
    <div className="flex items-start gap-2.5">
      <MapPin size={15} className="text-muted-foreground mt-0.5 shrink-0" />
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
          className="text-xs text-muted-foreground hover:text-brand transition-colors mt-1"
        >
          {address ? 'Edit' : 'Add'}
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
        setError(result.error ?? 'Address not saved')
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
      className="space-y-3 rounded-lg border border-border p-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit(form, false)
      }}
    >
      <div>
        <p className="text-sm font-medium text-foreground">{label.title}</p>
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

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={isPending}
          className="px-3 py-2 bg-brand hover:bg-brand-hover disabled:opacity-50 text-brand-foreground rounded-lg text-xs font-medium transition-colors"
        >
          {hasExisting ? 'Save correction' : 'Save'}
        </button>
        {hasExisting && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => submit(form, true)}
            className="px-3 py-2 border border-border hover:bg-muted disabled:opacity-50 rounded-lg text-xs font-medium transition-colors"
            title="Keeps the old address in the history"
          >
            Save as a move
          </button>
        )}
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </button>
        {hasExisting && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => submit(empty, false)}
            className="ml-auto px-3 py-2 text-xs text-muted-foreground hover:text-destructive disabled:opacity-50 transition-colors"
            title="Moves this address to the history"
          >
            Remove
          </button>
        )}
      </div>
      {hasExisting && (
        <p className="text-xs text-muted-foreground">
          Fixing a typo? Save correction. Moved? Save as a move keeps the old address in the
          history.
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input value={value} onChange={onChange} className={INPUT} />
    </label>
  )
}

function PastAddresses({ past }: { past: StoredAddress[] }) {
  return (
    <details className="group border-t border-border pt-4">
      <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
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

/** YYYY-MM-DD → "Dec 14, 2026" without a UTC shift. */
function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
