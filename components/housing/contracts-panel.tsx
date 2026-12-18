'use client'

import { Check, ChevronDown, ChevronUp, Clock, Eye, FileSignature, Info, X } from 'lucide-react'
import { useCallback, useEffect, useState, useTransition } from 'react'
import {
  createContractPacket,
  getContractPacketStatus,
  getResidentsForContract,
} from '@/actions/housing-contracts.action'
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

const STATUS_ICONS: Record<string, { icon: typeof Check; className: string; label: string }> = {
  signed: { icon: Check, className: 'text-green-600 dark:text-green-400', label: 'Signed' },
  viewed: { icon: Eye, className: 'text-blue-600 dark:text-blue-400', label: 'Viewed' },
  requested: { icon: Clock, className: 'text-amber-600 dark:text-amber-400', label: 'Pending' },
  declined: { icon: X, className: 'text-red-600 dark:text-red-400', label: 'Declined' },
  expired: { icon: Clock, className: 'text-muted-foreground', label: 'Expired' },
  revoked: { icon: X, className: 'text-muted-foreground', label: 'Revoked' },
}

export function ContractsPanel({ facilities, terms, activeTermId }: Props) {
  const [selectedFacility, setSelectedFacility] = useState(facilities[0]?.id ?? '')
  const [selectedTerm, setSelectedTerm] = useState(activeTermId ?? terms[0]?.id ?? '')
  const [status, setStatus] = useState<ContractPacketRollup | null | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [expanded, setExpanded] = useState(true)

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
      setLoadError(result.error ?? 'Could not load contract status')
    }
  }, [selectedFacility, selectedTerm])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  return (
    <div className="border border-border rounded-lg">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <FileSignature size={16} className="text-muted-foreground" />
          <span className="text-sm font-medium">Housing Contracts</span>
          {status && (
            <span className="text-xs text-muted-foreground">
              ({status.fully_signed_count}/{status.total} fully signed)
            </span>
          )}
        </div>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border pt-4">
          <div className="flex gap-3">
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              aria-label="Contract facility"
              className="rounded-md border border-input bg-background px-2 py-1.5 text-xs flex-1"
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <select
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              aria-label="Contract term"
              className="rounded-md border border-input bg-background px-2 py-1.5 text-xs flex-1"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {loadError && (
            <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
              {loadError}{' '}
              <button type="button" onClick={loadStatus} className="underline">
                Retry
              </button>
            </div>
          )}

          {notice && (
            <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 rounded px-3 py-2">
              {notice}
            </div>
          )}

          {status === undefined && !loadError && (
            <p className="text-xs text-muted-foreground">Loading...</p>
          )}

          {status === null && !showForm && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded px-3 py-2">
                <Info size={14} className="shrink-0 mt-0.5" />
                <span>
                  No contract packet exists for this facility and term. Creating one generates an
                  individual contract for each current resident (with their own rent and details)
                  and requests their signature.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Create Contract Packet
              </button>
            </div>
          )}

          {status && <ContractStatusView status={status} />}

          {status && !showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="text-xs px-3 py-1.5 rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors"
            >
              Add contracts for new residents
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
      )}
    </div>
  )
}

// ── Status view ───────────────────────────────────────────────────────────

function ContractStatusView({ status }: { status: ContractPacketRollup }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">
          {status.facility_name} — {status.term_name}
        </span>
        <span className="text-xs text-muted-foreground">
          {status.fully_signed_count} of {status.total} fully signed
        </span>
      </div>

      <div className="space-y-1.5">
        {status.residents.map((r) => {
          const si = STATUS_ICONS[r.resident_status ?? 'requested'] ?? STATUS_ICONS.requested
          const Icon = si.icon
          return (
            <div key={r.package_id} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Icon size={14} className={si.className} />
                <span>{r.person_name}</span>
                <span className="text-muted-foreground">({r.room_name})</span>
              </div>
              <span className="flex items-center gap-2 text-[11px]">
                <span className={si.className}>
                  {si.label}
                  {r.signed_at && (
                    <span className="text-muted-foreground ml-1">
                      {new Date(r.signed_at).toLocaleDateString()}
                    </span>
                  )}
                </span>
                <span
                  className={
                    r.manager_signed
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-muted-foreground'
                  }
                  title="Manager counter-signature"
                >
                  · mgr {r.manager_signed ? '✓' : 'pending'}
                </span>
              </span>
            </div>
          )
        })}
      </div>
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
        setResidentsError(result.error ?? 'Could not load residents')
      }
    }
    load()
  }, [facilityId, termId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!templateBody.trim()) {
      setError('Contract template body is required')
      return
    }
    if (!residents || residents.length === 0) {
      setError('No residents found for this facility and term')
      return
    }
    const missingRent = residents.filter((r) => !rentAmounts[r.person_id])
    if (missingRent.length > 0) {
      setError(`Missing rent amount for: ${missingRent.map((r) => r.person_name).join(', ')}`)
      return
    }
    if (createPayment && paymentAmount && Number.isNaN(Number.parseFloat(paymentAmount))) {
      setError('Payment amount must be a number (dollars)')
      return
    }

    if (
      !confirm(
        `Generate and send ${residents.length} contract${residents.length !== 1 ? 's' : ''}? Each resident gets their own sealed contract and a signature request — this cannot be un-sent (individual requests can be revoked later).`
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
        if (d?.failures?.length) parts.push(`Some failed: ${d.failures.join('; ')}`)
        if (d?.payment_notice) parts.push(d.payment_notice)
        onComplete(parts.length ? parts.join(' — ') : null)
      } else {
        setError(result.error ?? 'Failed to create contract packet')
      }
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-border rounded-lg p-4 space-y-4 bg-muted/20"
    >
      <h4 className="text-sm font-medium">Create Housing Contract Packet</h4>

      {error && (
        <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {error}
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label
            htmlFor="contract-template"
            className="text-xs font-medium text-muted-foreground block mb-1"
          >
            Contract Template
          </label>
          <textarea
            id="contract-template"
            value={templateBody}
            onChange={(e) => setTemplateBody(e.target.value)}
            rows={6}
            placeholder="Paste the contract template with {{placeholder}} variables..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            Variables like {'{{tenant_name}}'}, {'{{rent_amount}}'}, {'{{term_start}}'} are
            auto-filled per resident. Unknown placeholders block creation so a contract never goes
            out half-filled.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="contract-date"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              Contract Date
            </label>
            <input
              id="contract-date"
              type="date"
              value={contractDate}
              onChange={(e) => setContractDate(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="payment-due"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              Payment Due Date
            </label>
            <input
              id="payment-due"
              type="date"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Due by 11:59 PM chapter time ({zoneLongLabel(chapterTimeZone)}).
            </p>
          </div>
          <div>
            <label
              htmlFor="security-deposit"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              Security Deposit
            </label>
            <input
              id="security-deposit"
              type="text"
              value={securityDeposit}
              onChange={(e) => setSecurityDeposit(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="ac-charge"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              AC Charge
            </label>
            <input
              id="ac-charge"
              type="text"
              value={acCharge}
              onChange={(e) => setAcCharge(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="guest-threshold"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              Guest Threshold
            </label>
            <input
              id="guest-threshold"
              type="text"
              value={guestThreshold}
              onChange={(e) => setGuestThreshold(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="consent-text"
            className="text-xs font-medium text-muted-foreground block mb-1"
          >
            Consent Text
          </label>
          <textarea
            id="consent-text"
            value={consentText}
            onChange={(e) => setConsentText(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            The statement each resident agrees to when signing — it is recorded with their signature
            and cannot be changed afterwards.
          </p>
        </div>

        {residentsError ? (
          <p className="text-xs text-red-600 dark:text-red-400">{residentsError}</p>
        ) : residents === null ? (
          <p className="text-xs text-muted-foreground">Loading residents...</p>
        ) : residents.length === 0 ? (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            No residents currently assigned to rooms in this facility for the selected term.
          </p>
        ) : (
          <div>
            <span className="text-xs font-medium text-muted-foreground block mb-2">
              Residents & Rent Amounts ({residents.length})
            </span>
            <div className="space-y-1.5">
              {residents.map((r) => (
                <div key={r.person_id} className="flex items-center gap-2">
                  <span className="text-xs w-36 truncate">{r.person_name}</span>
                  <span className="text-[11px] text-muted-foreground w-20 truncate">
                    {r.room_name}
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. $2,500"
                    aria-label={`Rent amount for ${r.person_name}`}
                    value={rentAmounts[r.person_id] ?? ''}
                    onChange={(e) =>
                      setRentAmounts((prev) => ({ ...prev, [r.person_id]: e.target.value }))
                    }
                    className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={createPayment}
            onChange={(e) => setCreatePayment(e.target.checked)}
            className="rounded"
          />
          Create payment requirement for room & board
        </label>
        {createPayment && (
          <div className="pl-6">
            <label
              htmlFor="payment-amount"
              className="text-xs font-medium text-muted-foreground block mb-1"
            >
              Payment amount ($) — the tracked obligation per resident
            </label>
            <input
              id="payment-amount"
              type="number"
              step="0.01"
              min="0"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="e.g. 2500.00"
              className="w-48 rounded-md border border-input bg-background px-2 py-1.5 text-xs"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Assigned to the house-residents subgroup. Leave blank to create the requirement
              without a target amount.
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-border">
        <button
          type="button"
          onClick={onCancel}
          className="text-xs px-3 py-1.5 text-muted-foreground hover:bg-muted rounded transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || !residents || residents.length === 0}
          className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending
            ? 'Creating...'
            : `Create ${residents?.length ?? 0} Contract${(residents?.length ?? 0) !== 1 ? 's' : ''}`}
        </button>
      </div>
    </form>
  )
}
