'use client'

import { Check, Clock, Eye, FileSignature, X } from 'lucide-react'
import { useCallback, useEffect, useState, useTransition } from 'react'
import {
  createContractPacket,
  getContractPacketStatus,
  getResidentsForContract,
} from '@/actions/housing-contracts.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'
import type { ContractPacketRollup } from '@/dal/housing-contracts'
import { useOrg } from '@/lib/context/org-context'
import { todayLocal, zoneLongLabel } from '@/lib/utils/dates'

type Facility = { id: string; name: string; address: string | null }
type Term = { id: string; name: string }

type Props = {
  facilities: Facility[]
  terms: Term[]
  activeTermId: string | null
}

const DEFAULT_CONSENT =
  'I have read and understand the terms and conditions of this housing contract. I agree to abide by all provisions stated herein.'

const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const STATUS_PILL =
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'
const SELECT =
  'rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'

const STATUS_ICONS: Record<string, { icon: typeof Check; className: string; label: string }> = {
  signed: { icon: Check, className: 'bg-success/15 text-success', label: 'Signed' },
  viewed: { icon: Eye, className: 'bg-info/15 text-info', label: 'Opened, not signed' },
  requested: { icon: Clock, className: 'bg-warning/15 text-warning', label: 'Not opened yet' },
  declined: { icon: X, className: 'bg-destructive/10 text-destructive', label: 'Declined' },
  expired: { icon: Clock, className: 'bg-muted text-muted-foreground', label: 'Expired' },
  revoked: { icon: X, className: 'bg-muted text-muted-foreground', label: 'Cancelled' },
}

export function ContractsPanel({ facilities, terms, activeTermId }: Props) {
  const [selectedFacility, setSelectedFacility] = useState(facilities[0]?.id ?? '')
  const [selectedTerm, setSelectedTerm] = useState(activeTermId ?? terms[0]?.id ?? '')
  const [status, setStatus] = useState<ContractPacketRollup | null | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const loadStatus = useCallback(async () => {
    if (!selectedFacility || !selectedTerm) return
    setLoadError(null)
    const result = await getContractPacketStatus({
      facility_id: selectedFacility,
      term_id: selectedTerm,
    })
    if (result.success) {
      setStatus(result.data?.packet ?? null)
    } else {
      // An error must not masquerade as "no packet exists" — that invites
      // double-creation
      setStatus(undefined)
      setLoadError(result.error ?? 'Could not load the contracts.')
    }
  }, [selectedFacility, selectedTerm])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"
          >
            <FileSignature size={18} />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Housing contracts
            </h2>
            <p className="text-sm text-muted-foreground">
              Send each resident their contract and see who has signed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {facilities.length > 1 && (
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              aria-label="House"
              className={SELECT}
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            aria-label="Term"
            className={SELECT}
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-4 border-t border-border p-5">
        {loadError && (
          <p role="alert" className={`${ERROR_BANNER} flex items-center justify-between gap-3`}>
            {loadError}
            <button type="button" onClick={loadStatus} className="font-semibold underline">
              Try again
            </button>
          </p>
        )}

        {notice && (
          <p
            role="status"
            className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground"
          >
            {notice}
          </p>
        )}

        {status === undefined && !loadError && (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}

        {status === null && !showForm && (
          <div className="py-6 text-center">
            <p className="font-semibold text-foreground">No contracts sent for this term yet</p>
            <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">
              Each current resident gets their own contract, with their own rent, and is asked to
              sign it.
            </p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className={`${PILL} ${PILL_BRAND} mt-4`}
            >
              Set up contracts
            </button>
          </div>
        )}

        {status && <ContractStatusView status={status} />}

        {status && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className={`${PILL} ${PILL_QUIET}`}
          >
            Send contracts to new residents
          </button>
        )}

        {showForm && (
          <CreateContractForm
            facilityId={selectedFacility}
            termId={selectedTerm}
            onComplete={(resultNotice) => {
              setShowForm(false)
              setNotice(resultNotice)
              loadStatus()
            }}
            onCancel={() => setShowForm(false)}
          />
        )}
      </div>
    </section>
  )
}

// ── Status view ───────────────────────────────────────────────────────────

function ContractStatusView({ status }: { status: ContractPacketRollup }) {
  const pct = status.total > 0 ? Math.round((status.fully_signed_count / status.total) * 100) : 0
  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold text-foreground">
            {status.facility_name} · {status.term_name}
          </span>
          <span className="text-sm text-muted-foreground">
            {status.fully_signed_count} of {status.total} signed by everyone
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="divide-y divide-border">
        {status.residents.map((r) => {
          const si = STATUS_ICONS[r.resident_status ?? 'requested'] ?? STATUS_ICONS.requested
          const Icon = si.icon
          return (
            <li key={r.package_id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">
                  {r.person_name}
                </span>
                <span className="block text-xs text-muted-foreground">{r.room_name}</span>
              </span>
              <span className={`${STATUS_PILL} ${si.className}`}>
                <Icon size={12} aria-hidden="true" />
                {si.label}
                {r.signed_at &&
                  ` ${new Date(r.signed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
              </span>
              <span
                className={`${STATUS_PILL} ${
                  r.manager_signed ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
                }`}
              >
                {r.manager_signed && <Check size={12} aria-hidden="true" />}
                {r.manager_signed ? 'Manager signed' : 'Manager not signed yet'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ── Create form ───────────────────────────────────────────────────────────

function CreateContractForm({
  facilityId,
  termId,
  onComplete,
  onCancel,
}: {
  facilityId: string
  termId: string
  onComplete: (notice: string | null) => void
  onCancel: () => void
}) {
  const [isPending, startTransition] = useTransition()
  // The payment due date is a chapter date (Phase 19); the server converts it
  const { chapterTimeZone } = useOrg()
  const [error, setError] = useState<string | null>(null)
  const [residents, setResidents] = useState<Array<{
    person_id: string
    person_name: string
    room_name: string
  }> | null>(null)
  const [residentsError, setResidentsError] = useState<string | null>(null)
  const [rentAmounts, setRentAmounts] = useState<Record<string, string>>({})
  const [contractDate, setContractDate] = useState(todayLocal())
  const [securityDeposit, setSecurityDeposit] = useState('$300')
  const [paymentDueDate, setPaymentDueDate] = useState('')
  const [acCharge, setAcCharge] = useState('$50.00')
  const [guestThreshold, setGuestThreshold] = useState('10')
  const [consentText, setConsentText] = useState(DEFAULT_CONSENT)
  const [createPayment, setCreatePayment] = useState(true)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [templateBody, setTemplateBody] = useState('')

  useEffect(() => {
    async function load() {
      setResidentsError(null)
      const result = await getResidentsForContract({
        facility_id: facilityId,
        term_id: termId,
      })
      if (result.success && result.data) {
        setResidents(result.data)
      } else {
        setResidents(null)
        setResidentsError(result.error ?? 'Could not load the residents.')
      }
    }
    load()
  }, [facilityId, termId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!templateBody.trim()) {
      setError('Paste the contract wording first.')
      return
    }
    if (!residents || residents.length === 0) {
      setError('Nobody is living in this house for the chosen term.')
      return
    }
    const missingRent = residents.filter((r) => !rentAmounts[r.person_id])
    if (missingRent.length > 0) {
      setError(`Enter the rent for: ${missingRent.map((r) => r.person_name).join(', ')}`)
      return
    }
    if (createPayment && paymentAmount && Number.isNaN(Number.parseFloat(paymentAmount))) {
      setError('The payment amount must be a number of dollars.')
      return
    }

    if (
      !confirm(
        `Send ${residents.length} contract${residents.length !== 1 ? 's' : ''}?\n\nEach resident gets their own contract and is asked to sign it. This cannot be undone, though a single request can be cancelled later.`
      )
    )
      return

    startTransition(async () => {
      const result = await createContractPacket({
        facility_id: facilityId,
        term_id: termId,
        template_body: templateBody,
        contract_date: contractDate,
        security_deposit: securityDeposit,
        rent_amounts: rentAmounts,
        payment_due_date: paymentDueDate,
        ac_charge: acCharge,
        guest_threshold: guestThreshold,
        consent_text: consentText,
        create_payment_requirement: createPayment,
        payment_amount: paymentAmount ? Number.parseFloat(paymentAmount) : undefined,
        payment_due_at: paymentDueDate || null,
      })

      if (result.success) {
        const d = result.data
        const parts: string[] = []
        if (d?.failures?.length) parts.push(`Some were not sent: ${d.failures.join('; ')}`)
        if (d?.payment_notice) parts.push(d.payment_notice)
        onComplete(parts.length ? parts.join(' — ') : null)
      } else {
        setError(result.error ?? 'Could not send the contracts. Please try again.')
      }
    })
  }

  const count = residents?.length ?? 0

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-border bg-muted/30 p-5"
    >
      <div>
        <h3 className="text-[15px] font-semibold text-foreground">Set up contracts</h3>
        <p className="text-sm text-muted-foreground">
          One contract is made for each resident from the wording below.
        </p>
      </div>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-xs font-semibold text-muted-foreground">
          1. The contract
        </legend>
        <div>
          <label htmlFor="contract-template" className={FIELD_LABEL}>
            Contract wording
          </label>
          <textarea
            id="contract-template"
            value={templateBody}
            onChange={(e) => setTemplateBody(e.target.value)}
            rows={6}
            placeholder="Paste the contract here"
            className={`${FIELD_INPUT} font-mono text-xs`}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Blanks like {'{{tenant_name}}'}, {'{{rent_amount}}'} and {'{{term_start}}'} are filled
            in for each resident. A blank the app does not know stops the contracts from being sent,
            so nobody gets one half-filled.
          </p>
        </div>
        <div>
          <label htmlFor="contract-date" className={FIELD_LABEL}>
            Contract date
          </label>
          <input
            id="contract-date"
            type="date"
            value={contractDate}
            onChange={(e) => setContractDate(e.target.value)}
            className={`${FIELD_INPUT} sm:w-56`}
          />
        </div>
        <div>
          <label htmlFor="consent-text" className={FIELD_LABEL}>
            What the resident agrees to
          </label>
          <textarea
            id="consent-text"
            value={consentText}
            onChange={(e) => setConsentText(e.target.value)}
            rows={2}
            className={FIELD_INPUT}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Recorded with their signature. It cannot be changed afterwards.
          </p>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-semibold text-muted-foreground">
          2. Amounts and dates
        </legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="security-deposit" className={FIELD_LABEL}>
              Security deposit
            </label>
            <input
              id="security-deposit"
              type="text"
              value={securityDeposit}
              onChange={(e) => setSecurityDeposit(e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="ac-charge" className={FIELD_LABEL}>
              Air conditioning charge
            </label>
            <input
              id="ac-charge"
              type="text"
              value={acCharge}
              onChange={(e) => setAcCharge(e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="guest-threshold" className={FIELD_LABEL}>
              Guest threshold
            </label>
            <input
              id="guest-threshold"
              type="text"
              value={guestThreshold}
              onChange={(e) => setGuestThreshold(e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
          <div>
            <label htmlFor="payment-due" className={FIELD_LABEL}>
              Payment due date
            </label>
            <input
              id="payment-due"
              type="date"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate(e.target.value)}
              className={FIELD_INPUT}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Due by 11:59 PM chapter time ({zoneLongLabel(chapterTimeZone)}).
            </p>
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-semibold text-muted-foreground">
          3. Rent for each resident{count > 0 ? ` (${count})` : ''}
        </legend>
        {residentsError ? (
          <p role="alert" className={ERROR_BANNER}>
            {residentsError}
          </p>
        ) : residents === null ? (
          <p className="text-sm text-muted-foreground">Loading residents…</p>
        ) : residents.length === 0 ? (
          <p className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground">
            Nobody is living in this house for the chosen term. Add residents to rooms first.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {residents.map((r) => (
              <li key={r.person_id} className="flex items-center gap-3 px-3.5 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {r.person_name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {r.room_name}
                  </span>
                </span>
                <input
                  type="text"
                  placeholder="$2,500"
                  aria-label={`Rent for ${r.person_name}`}
                  value={rentAmounts[r.person_id] ?? ''}
                  onChange={(e) =>
                    setRentAmounts((prev) => ({ ...prev, [r.person_id]: e.target.value }))
                  }
                  className={`${FIELD_INPUT} w-36 py-2`}
                />
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-semibold text-muted-foreground">
          4. Track the payment
        </legend>
        <label className="flex items-start gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            checked={createPayment}
            onChange={(e) => setCreatePayment(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-brand"
          />
          <span>
            <span className="font-medium">Also add a room and board payment to Requirements</span>
            <span className="block text-xs text-muted-foreground">
              It goes to everyone in the house residents subgroup.
            </span>
          </span>
        </label>
        {createPayment && (
          <div className="mt-3 pl-6">
            <label htmlFor="payment-amount" className={FIELD_LABEL}>
              Amount each resident owes, in dollars{' '}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="payment-amount"
              type="number"
              step="0.01"
              min="0"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="2500.00"
              className={`${FIELD_INPUT} sm:w-56`}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Leave it empty to track the payment without an amount.
            </p>
          </div>
        )}
      </fieldset>

      {error && (
        <p role="alert" className={ERROR_BANNER}>
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button type="button" onClick={onCancel} className={`${PILL} ${PILL_QUIET}`}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || count === 0}
          className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
        >
          {isPending ? 'Sending…' : `Send ${count} contract${count !== 1 ? 's' : ''}`}
        </button>
      </div>
    </form>
  )
}
