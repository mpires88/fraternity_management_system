'use client'

import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FileSignature,
  Globe,
  Shield,
  X,
  XCircle,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  cancelSigningPackage,
  declineDocument,
  recordSignatureView,
  sealForSigning,
  signDocument,
} from '@/actions/document-signing.action'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { PackageWithSignatures, SignatureRow } from '@/dal/document-signing'

type Props = {
  packages: PackageWithSignatures[]
  personId: string
  isAdmin: boolean
}

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  draft: 'outline',
  sealed: 'secondary',
  pending_signatures: 'default',
  fully_signed: 'default',
  declined: 'destructive',
  canceled: 'outline',
  expired: 'destructive',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sealed: 'Sealed',
  pending_signatures: 'Awaiting Signatures',
  fully_signed: 'Fully Signed',
  declined: 'Declined',
  canceled: 'Canceled',
  expired: 'Expired',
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
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <FileSignature size={18} />
        Signing
      </h2>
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
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[pkg.signing_status] ?? 'outline'}>
            {STATUS_LABEL[pkg.signing_status] ?? pkg.signing_status}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {signedCount}/{totalCount} signed
          </span>
        </div>
        {pkg.sealed_at && (
          <span className="text-xs text-muted-foreground">
            Sealed {new Date(pkg.sealed_at).toLocaleDateString()}
          </span>
        )}
      </div>

      {actionError && (
        <div className="mx-4 mt-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {actionError}
        </div>
      )}

      {/* Manager: a draft package must be sealed before anyone can sign */}
      {(isAdmin || isCreator) && pkg.signing_status === 'draft' && (
        <div className="p-4 border-b border-border space-y-2">
          <p className="text-xs text-muted-foreground">
            This package is a draft. Sealing locks the document content, records its fingerprint,
            and sends signature requests — the content cannot change afterwards.
          </p>
          <Button size="xs" disabled={isPending} onClick={handleSeal}>
            Seal &amp; Request Signatures
          </Button>
        </div>
      )}

      {/* Signer view — shown when the current user has a signature row */}
      {mySig && isPendingSignatures && (
        <div className="p-4 border-b border-border bg-muted/30">
          <SignerView
            sig={mySig}
            canSign={!!canSign}
            isPending={isPending}
            onSign={() => setSignDialogOpen(true)}
            onDecline={() => setDeclineDialogOpen(true)}
          />
        </div>
      )}

      {/* Signing progress */}
      <div className="p-4 space-y-2">
        <h3 className="text-sm font-medium text-foreground">Signatures</h3>
        <div className="space-y-1.5">
          {pkg.signatures.map((sig) => (
            <SignatureProgressRow key={sig.id} sig={sig} />
          ))}
        </div>
      </div>

      {/* Manager actions */}
      {(isAdmin || isCreator) && isPendingSignatures && (
        <div className="flex items-center gap-2 px-4 pb-4">
          <Button
            size="xs"
            variant="destructive"
            disabled={isPending}
            onClick={() => setCancelDialogOpen(true)}
          >
            Cancel Signing
          </Button>
        </div>
      )}

      {/* Audit trail */}
      {isAdmin && (
        <div className="border-t border-border">
          <button
            onClick={() => setAuditOpen(!auditOpen)}
            className="flex items-center justify-between w-full px-4 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              <Shield size={14} />
              Signature Audit Trail
            </span>
            {auditOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {auditOpen && <AuditTrail signatures={pkg.signatures} />}
        </div>
      )}

      {/* Sign confirmation dialog */}
      <Dialog open={signDialogOpen} onOpenChange={setSignDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sign Document</DialogTitle>
            <DialogDescription>
              By signing, you agree to the terms of this document. Your signature, IP address, and
              timestamp will be recorded.
            </DialogDescription>
          </DialogHeader>
          {mySig?.consent_text && (
            <div className="rounded-md border border-border bg-muted/50 p-3 text-sm text-foreground">
              {mySig.consent_text}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSignDialogOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleSign} disabled={isPending}>
              <Check size={14} className="mr-1" />I Agree — Sign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decline confirmation dialog */}
      <Dialog open={declineDialogOpen} onOpenChange={setDeclineDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline to Sign</DialogTitle>
            <DialogDescription>
              Declining will mark the entire signing package as declined. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeclineDialogOpen(false)}
              disabled={isPending}
            >
              Go Back
            </Button>
            <Button variant="destructive" onClick={handleDecline} disabled={isPending}>
              <X size={14} className="mr-1" />
              Decline
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel signing dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Signing</DialogTitle>
            <DialogDescription>
              This will cancel the signing package and revoke all pending signatures. Signatures
              already recorded will be preserved. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={isPending}
            >
              Go Back
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={isPending}>
              <XCircle size={14} className="mr-1" />
              Cancel Signing
            </Button>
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
      <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
        <Check size={16} />
        You signed this document on {sig.signed_at && new Date(sig.signed_at).toLocaleString()}.
      </div>
    )
  }

  if (sig.status === 'declined') {
    return (
      <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
        <X size={16} />
        You declined this document.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-foreground">
        Your signature has been requested on this document. Please review the content carefully
        before signing.
      </p>
      {canSign && (
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={isPending} onClick={onSign}>
            <FileSignature size={14} className="mr-1" />
            Sign Document
          </Button>
          <Button size="sm" variant="outline" disabled={isPending} onClick={onDecline}>
            Decline
          </Button>
        </div>
      )}
    </div>
  )
}

function SignatureProgressRow({ sig }: { sig: SignatureRow }) {
  const Icon = SIG_STATUS_ICON[sig.status] ?? Clock
  const statusColors: Record<string, string> = {
    signed: 'text-green-600 dark:text-green-400',
    viewed: 'text-blue-600 dark:text-blue-400',
    requested: 'text-muted-foreground',
    declined: 'text-red-600 dark:text-red-400',
    expired: 'text-amber-600 dark:text-amber-400',
    revoked: 'text-muted-foreground',
  }
  const statusLabel: Record<string, string> = {
    signed: 'Signed',
    viewed: 'Viewed',
    requested: 'Pending',
    declined: 'Declined',
    expired: 'Expired',
    revoked: 'Revoked',
  }

  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <div className="flex items-center gap-2 min-w-0">
        <Icon size={14} className={statusColors[sig.status] ?? 'text-muted-foreground'} />
        <span className="text-foreground truncate">
          {sig.signer_name ?? sig.signer_email ?? 'Unknown'}
        </span>
        {sig.signer_role && (
          <span className="text-xs text-muted-foreground">({sig.signer_role})</span>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={`text-xs ${statusColors[sig.status] ?? 'text-muted-foreground'}`}>
          {statusLabel[sig.status] ?? sig.status}
        </span>
        {sig.signed_at && (
          <span className="text-xs text-muted-foreground">
            {new Date(sig.signed_at).toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  )
}

function AuditTrail({ signatures }: { signatures: SignatureRow[] }) {
  return (
    <div className="px-4 pb-4">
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
