'use client'

import { Check, ChevronDown, ChevronUp, Clock, Eye, Globe, Shield, X, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  cancelSigningPackage,
  declineDocument,
  recordSignatureView,
  sealForSigning,
  signDocument,
} from '@/actions/document-signing.action'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE, PILL_QUIET } from '@/components/home/pill-styles'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { PackageWithSignatures, SignatureRow } from '@/dal/document-signing'

type Props = {
  packages: PackageWithSignatures[]
  personId: string
  isAdmin: boolean
}

const STATUS_PILL: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  sealed: 'bg-muted text-muted-foreground',
  pending_signatures: 'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300',
  fully_signed: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300',
  declined: 'bg-destructive/10 text-destructive',
  canceled: 'bg-muted text-muted-foreground',
  expired: 'bg-destructive/10 text-destructive',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Not sent yet',
  sealed: 'Sealed',
  pending_signatures: 'Waiting for signatures',
  fully_signed: 'Fully signed',
  declined: 'Declined',
  canceled: 'Canceled',
  expired: 'Expired',
}

const QUIET = `${PILL} ${PILL_QUIET} disabled:opacity-50`
const BRAND = `${PILL} ${PILL_BRAND} disabled:opacity-50`
const DESTRUCTIVE = `${PILL} ${PILL_DESTRUCTIVE} disabled:opacity-50`
const DIALOG = 'rounded-2xl p-6 sm:max-w-md'
const DIALOG_FOOTER = '-mx-6 -mb-6 rounded-b-2xl px-6 py-4'

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

const SIG_STATUS_ICON: Record<string, typeof Check> = {
  signed: Check,
  viewed: Eye,
  requested: Clock,
  declined: X,
  expired: Clock,
  revoked: XCircle,
}

export function SigningPanel({ packages, personId, isAdmin }: Props) {
  if (packages.length === 0) return null

  const activePackage =
    packages.find(
      (p) => p.signing_status === 'pending_signatures' || p.signing_status === 'fully_signed'
    ) ?? packages[0]

  return (
    <div>
      <h2 className="text-base font-semibold tracking-tight text-foreground mb-2.5">Signatures</h2>
      <PackageView pkg={activePackage} personId={personId} isAdmin={isAdmin} />
    </div>
  )
}

function PackageView({
  pkg,
  personId,
  isAdmin,
}: {
  pkg: PackageWithSignatures
  personId: string
  isAdmin: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [signDialogOpen, setSignDialogOpen] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const mySig = pkg.signatures.find((s) => s.signer_person_id === personId)
  const isCreator = pkg.created_by === personId
  const canSign = mySig && (mySig.status === 'requested' || mySig.status === 'viewed')
  const isPendingSignatures = pkg.signing_status === 'pending_signatures'

  const viewRecorded = useRef(false)
  useEffect(() => {
    if (mySig && mySig.status === 'requested' && !viewRecorded.current) {
      viewRecorded.current = true
      recordSignatureView({ signature_id: mySig.id })
    }
  }, [mySig])

  function handleSign() {
    if (!mySig) return
    setActionError(null)
    startTransition(async () => {
      // The consent text of record is the one stored on the signature row —
      // it is never sent from the client
      const result = await signDocument({ signature_id: mySig.id })
      setSignDialogOpen(false)
      if (result.success) {
        router.refresh()
      } else {
        setActionError(result.error ?? 'Signing failed — please try again')
      }
    })
  }

  function handleDecline() {
    if (!mySig) return
    setActionError(null)
    startTransition(async () => {
      const result = await declineDocument({ signature_id: mySig.id })
      setDeclineDialogOpen(false)
      if (result.success) {
        router.refresh()
      } else {
        setActionError(result.error ?? 'Decline failed — please try again')
      }
    })
  }

  function handleCancel() {
    setActionError(null)
    startTransition(async () => {
      const result = await cancelSigningPackage({ package_id: pkg.id })
      setCancelDialogOpen(false)
      if (result.success) {
        router.refresh()
      } else {
        setActionError(result.error ?? 'Cancel failed — please try again')
      }
    })
  }

  function handleSeal() {
    setActionError(null)
    startTransition(async () => {
      const result = await sealForSigning({ package_id: pkg.id })
      if (result.success) {
        router.refresh()
      } else {
        setActionError(result.error ?? 'Seal failed — please try again')
      }
    })
  }

  const signedCount = pkg.signatures.filter((s) => s.status === 'signed').length
  const totalCount = pkg.signatures.length

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-3.5 md:px-5 border-b border-border">
        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[pkg.signing_status] ?? STATUS_PILL.draft}`}
          >
            {STATUS_LABEL[pkg.signing_status] ?? pkg.signing_status}
          </span>
          <span className="text-sm text-muted-foreground">
            {signedCount} of {totalCount} signed
          </span>
        </div>
        <span className="text-[13px] text-muted-foreground">
          {isPendingSignatures && pkg.signing_deadline ? (
            <>
              Sign by <DeadlineText iso={pkg.signing_deadline} />
            </>
          ) : (
            pkg.sealed_at && `Sealed ${shortDate(pkg.sealed_at)}`
          )}
        </span>
      </div>

      {actionError && (
        <p
          role="alert"
          className="mx-4 md:mx-5 mt-3.5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}

      {/* Manager: a draft package must be sealed before anyone can sign */}
      {(isAdmin || isCreator) && pkg.signing_status === 'draft' && (
        <div className="px-4 py-4 md:px-5 border-b border-border space-y-3">
          <p className="text-sm text-muted-foreground">
            Nobody has been asked to sign yet. Sealing locks the document text, records its
            fingerprint and sends the signature requests. The text cannot change afterwards.
          </p>
          <button type="button" className={BRAND} disabled={isPending} onClick={handleSeal}>
            Seal and request signatures
          </button>
        </div>
      )}

      {/* Signer view — shown when the current user has a signature row */}
      {mySig && isPendingSignatures && (
        <div className="px-4 py-4 md:px-5 border-b border-border bg-brand/5">
          <SignerView
            sig={mySig}
            canSign={!!canSign}
            isPending={isPending}
            onSign={() => setSignDialogOpen(true)}
            onDecline={() => setDeclineDialogOpen(true)}
          />
        </div>
      )}

      <ul className="divide-y divide-border">
        {pkg.signatures.map((sig) => (
          <SignatureProgressRow key={sig.id} sig={sig} />
        ))}
      </ul>

      {/* Manager actions */}
      {(isAdmin || isCreator) && isPendingSignatures && (
        <div className="px-4 py-3.5 md:px-5 border-t border-border">
          <button
            type="button"
            className={QUIET}
            disabled={isPending}
            onClick={() => setCancelDialogOpen(true)}
          >
            Cancel signing
          </button>
        </div>
      )}

      {/* Audit trail */}
      {isAdmin && (
        <div className="border-t border-border">
          <button
            type="button"
            aria-expanded={auditOpen}
            onClick={() => setAuditOpen(!auditOpen)}
            className="flex items-center justify-between w-full px-4 py-3 md:px-5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Shield size={15} />
              Signature audit trail
            </span>
            {auditOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {auditOpen && <AuditTrail signatures={pkg.signatures} />}
        </div>
      )}

      {/* Sign confirmation dialog */}
      <Dialog open={signDialogOpen} onOpenChange={setSignDialogOpen}>
        <DialogContent className={DIALOG}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight">
              Sign this document
            </DialogTitle>
            <DialogDescription>
              By signing, you agree to the terms of this document. Your signature, IP address, and
              timestamp will be recorded.
            </DialogDescription>
          </DialogHeader>
          {mySig?.consent_text && (
            <div className="rounded-xl border border-border bg-muted/50 p-3.5 text-sm text-foreground">
              {mySig.consent_text}
            </div>
          )}
          <DialogFooter className={DIALOG_FOOTER}>
            <button
              type="button"
              className={QUIET}
              onClick={() => setSignDialogOpen(false)}
              disabled={isPending}
            >
              Cancel
            </button>
            <button type="button" className={BRAND} onClick={handleSign} disabled={isPending}>
              {isPending ? 'Signing…' : 'I agree, sign'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decline confirmation dialog */}
      <Dialog open={declineDialogOpen} onOpenChange={setDeclineDialogOpen}>
        <DialogContent className={DIALOG}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight">
              Decline to sign
            </DialogTitle>
            <DialogDescription>
              Declining will mark the entire signing package as declined. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className={DIALOG_FOOTER}>
            <button
              type="button"
              className={QUIET}
              onClick={() => setDeclineDialogOpen(false)}
              disabled={isPending}
            >
              Go back
            </button>
            <button
              type="button"
              className={DESTRUCTIVE}
              onClick={handleDecline}
              disabled={isPending}
            >
              Decline
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel signing dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className={DIALOG}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight">
              Cancel signing
            </DialogTitle>
            <DialogDescription>
              This will cancel the signing package and revoke all pending signatures. Signatures
              already recorded will be preserved. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className={DIALOG_FOOTER}>
            <button
              type="button"
              className={QUIET}
              onClick={() => setCancelDialogOpen(false)}
              disabled={isPending}
            >
              Go back
            </button>
            <button
              type="button"
              className={DESTRUCTIVE}
              onClick={handleCancel}
              disabled={isPending}
            >
              Cancel signing
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SignerView({
  sig,
  canSign,
  isPending,
  onSign,
  onDecline,
}: {
  sig: SignatureRow
  canSign: boolean
  isPending: boolean
  onSign: () => void
  onDecline: () => void
}) {
  if (sig.status === 'signed') {
    return (
      <p className="flex items-center gap-2 text-sm text-foreground">
        <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
        You signed this document on {sig.signed_at && new Date(sig.signed_at).toLocaleString()}.
      </p>
    )
  }

  if (sig.status === 'declined') {
    return (
      <p className="flex items-center gap-2 text-sm text-destructive">
        <X size={16} />
        You declined this document.
      </p>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-foreground">Your signature is needed</p>
        <p className="text-sm text-muted-foreground">Read the document above before you sign.</p>
      </div>
      {canSign && (
        <div className="flex items-center gap-2">
          <button type="button" className={QUIET} disabled={isPending} onClick={onDecline}>
            Decline
          </button>
          <button type="button" className={BRAND} disabled={isPending} onClick={onSign}>
            Sign document
          </button>
        </div>
      )}
    </div>
  )
}

function SignatureProgressRow({ sig }: { sig: SignatureRow }) {
  const Icon = SIG_STATUS_ICON[sig.status] ?? Clock
  const tile: Record<string, string> = {
    signed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    viewed: 'bg-brand/10 text-brand',
    declined: 'bg-destructive/10 text-destructive',
    expired: 'bg-destructive/10 text-destructive',
  }
  const statusLabel: Record<string, string> = {
    signed: 'Signed',
    viewed: 'Opened, not signed',
    requested: 'Not opened yet',
    declined: 'Declined',
    expired: 'Expired',
    revoked: 'Revoked',
  }

  return (
    <li className="flex items-center gap-3.5 px-4 py-3 md:px-5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tile[sig.status] ?? 'bg-muted text-muted-foreground'}`}
      >
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground truncate">
          {sig.signer_name ?? sig.signer_email ?? 'Unknown'}
        </span>
        {sig.signer_role && (
          <span className="block text-[13px] text-muted-foreground">{sig.signer_role}</span>
        )}
      </span>
      <span className="shrink-0 text-[13px] text-muted-foreground">
        {statusLabel[sig.status] ?? sig.status}
        {sig.signed_at && ` · ${shortDate(sig.signed_at)}`}
      </span>
    </li>
  )
}

function AuditTrail({ signatures }: { signatures: SignatureRow[] }) {
  return (
    <div className="px-4 md:px-5 pb-4">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="text-left py-1.5 pr-3 font-medium">Signer</th>
              <th className="text-left py-1.5 pr-3 font-medium">Role</th>
              <th className="text-left py-1.5 pr-3 font-medium">Status</th>
              <th className="text-left py-1.5 pr-3 font-medium">Viewed</th>
              <th className="text-left py-1.5 pr-3 font-medium">Signed</th>
              <th className="text-left py-1.5 pr-3 font-medium">IP</th>
              <th className="text-left py-1.5 font-medium">User Agent</th>
            </tr>
          </thead>
          <tbody>
            {signatures.map((sig) => (
              <tr key={sig.id} className="border-b border-border last:border-0">
                <td className="py-1.5 pr-3 text-foreground">
                  {sig.signer_name ?? sig.signer_email ?? '—'}
                </td>
                <td className="py-1.5 pr-3 text-muted-foreground">{sig.signer_role ?? '—'}</td>
                <td className="py-1.5 pr-3 text-foreground">{sig.status}</td>
                <td className="py-1.5 pr-3 text-muted-foreground">
                  {sig.viewed_at ? new Date(sig.viewed_at).toLocaleString() : '—'}
                </td>
                <td className="py-1.5 pr-3 text-muted-foreground">
                  {sig.signed_at ? new Date(sig.signed_at).toLocaleString() : '—'}
                </td>
                <td className="py-1.5 pr-3 text-muted-foreground font-mono">
                  <span className="flex items-center gap-1">
                    {sig.ip_address ? (
                      <>
                        <Globe size={10} />
                        {sig.ip_address}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                </td>
                <td className="py-1.5 text-muted-foreground max-w-[200px] truncate">
                  {sig.user_agent ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
