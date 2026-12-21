'use client'

import { ArrowLeftRight, BedDouble, DoorOpen, Plus, Users } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { assignRoom, endAssignment, swapResidents } from '@/actions/housing.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { FacilityWithRooms, RoomAssignment, RoomWithOccupants } from '@/dal/housing'
import { formatDay, todayLocal } from '@/lib/utils/dates'

type Member = { id: string; name: string }
type Term = { id: string; name: string }

type Props = {
  facilities: FacilityWithRooms[]
  canManage: boolean
  members: Member[]
  terms: Term[]
  selectedTermId: string | null
  activeTermId: string | null
}

const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const SMALL = 'rounded-full px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50'

/** The DB's capacity rule (see enforce_lottery_pick): ideal_capacity wins,
 * plain capacity is the fallback, both NULL means unlimited. */
const effectiveCapacity = (room: RoomWithOccupants) => room.ideal_capacity ?? room.capacity

const isCurrent = (a: RoomAssignment) => a.ends_on === null || a.ends_on >= todayLocal()

const plural = (n: number, word: string) => `${n} ${word}${n !== 1 ? 's' : ''}`

export function OccupancyView({
  facilities,
  canManage,
  members,
  terms,
  selectedTermId,
  activeTermId,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [actionError, setActionError] = useState<string | null>(null)
  const [swapSource, setSwapSource] = useState<RoomAssignment | null>(null)

  const termId = selectedTermId ?? ''

  function refresh() {
    setActionError(null)
    startTransition(() => router.refresh())
  }

  function handleTermChange(newTermId: string) {
    const url = new URL(window.location.href)
    url.searchParams.set('term', newTermId)
    router.push(url.pathname + url.search)
  }

  const rooms = facilities.flatMap((f) => f.rooms.filter((r) => r.is_active))
  const residents = rooms.reduce((s, r) => s + r.occupants.filter(isCurrent).length, 0)
  // Rooms with no capacity set hold any number, so they add no open beds
  const openBeds = rooms.reduce((s, r) => {
    const cap = effectiveCapacity(r)
    return cap === null ? s : s + Math.max(cap - r.occupants.filter(isCurrent).length, 0)
  }, 0)
  const viewingOtherTerm = activeTermId !== null && termId !== activeTermId

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <dl className="grid grid-cols-3 gap-2 max-sm:w-full sm:gap-3">
          <Stat icon={<Users size={16} />} label="Residents" value={residents} />
          <Stat icon={<DoorOpen size={16} />} label="Rooms" value={rooms.length} />
          <Stat icon={<BedDouble size={16} />} label="Open beds" value={openBeds} />
        </dl>
        {terms.length > 1 && (
          <div>
            <label htmlFor="occupancy-term" className={FIELD_LABEL}>
              Term
            </label>
            <select
              id="occupancy-term"
              value={termId}
              onChange={(e) => handleTermChange(e.target.value)}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.id === activeTermId ? ' (current)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {viewingOtherTerm && (
        <p className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground">
          <span className="font-semibold">This is not the current term.</span>
          {canManage && ' Anyone you add here is added to this term, not the current one.'}
        </p>
      )}

      {canManage &&
        rooms.length > 0 &&
        (swapSource ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-sm text-foreground"
          >
            <span>
              <span className="font-semibold">Swapping {swapSource.member_name}.</span> Now choose
              &ldquo;Swap with&rdquo; next to the person to trade rooms with.
            </span>
            <button
              type="button"
              onClick={() => setSwapSource(null)}
              className={`${PILL} ${PILL_QUIET}`}
            >
              Cancel swap
            </button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            To trade two people&apos;s rooms, choose Swap next to one of them, then &ldquo;Swap
            with&rdquo; next to the other.
          </p>
        ))}

      {actionError && (
        <p role="alert" className={ERROR_BANNER}>
          {actionError}
        </p>
      )}

      {rooms.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="font-semibold text-foreground">No rooms set up yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            An organization admin adds the house and its rooms under Admin → Housing. After that you
            can track who lives where.
          </p>
        </div>
      ) : (
        facilities.map((facility) => (
          <FacilitySection
            key={facility.id}
            facility={facility}
            canManage={canManage}
            members={members}
            termId={termId}
            swapSource={swapSource}
            onSwapStart={setSwapSource}
            onAction={refresh}
            onError={setActionError}
            isPending={isPending}
          />
        ))
      )}
    </div>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 sm:px-4">
      <span
        aria-hidden="true"
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand sm:flex"
      >
        {icon}
      </span>
      <div>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-xl leading-tight font-semibold tabular-nums text-foreground">
          {value}
        </dd>
      </div>
    </div>
  )
}

// ── Facility Section ───────────────────────────────────────────────────────

type RoomActions = {
  canManage: boolean
  members: Member[]
  termId: string
  swapSource: RoomAssignment | null
  onSwapStart: (a: RoomAssignment | null) => void
  onAction: () => void
  onError: (msg: string | null) => void
  isPending: boolean
}

function FacilitySection({ facility, ...actions }: { facility: FacilityWithRooms } & RoomActions) {
  const activeRooms = facility.rooms.filter((r) => r.is_active)

  if (activeRooms.length === 0) return null

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{facility.name}</h2>
        {facility.street_address && (
          <span className="text-sm text-muted-foreground">{facility.street_address}</span>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {plural(activeRooms.length, 'room')}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {activeRooms.map((room) => (
          <RoomCard key={room.id} room={room} {...actions} />
        ))}
      </div>
    </section>
  )
}

// ── Room Card ──────────────────────────────────────────────────────────────

function RoomCard({
  room,
  canManage,
  members,
  termId,
  swapSource,
  onSwapStart,
  onAction,
  onError,
  isPending,
}: { room: RoomWithOccupants } & RoomActions) {
  const [showAssign, setShowAssign] = useState(false)
  const [acting, setActing] = useState(false)

  const current = room.occupants.filter(isCurrent)
  const past = room.occupants.filter((o) => !isCurrent(o))
  const capacity = effectiveCapacity(room)
  const isFull = capacity !== null && current.length >= capacity
  const busy = acting || isPending

  const assignedMemberIds = new Set(current.map((o) => o.member_id))
  const availableMembers = members.filter((m) => !assignedMemberIds.has(m.id))

  async function act(fn: () => Promise<{ success: boolean; error?: string }>) {
    setActing(true)
    onError(null)
    try {
      const result = await fn()
      if (result.success) {
        onAction()
      } else {
        onError(result.error ?? 'That did not work. Please try again.')
      }
    } finally {
      setActing(false)
    }
  }

  const where = [room.room_number && `#${room.room_number}`, room.floor].filter(Boolean).join(' · ')

  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-foreground">{room.name}</h3>
          {where && <p className="text-xs text-muted-foreground">{where}</p>}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isFull ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
          }`}
        >
          {capacity === null
            ? plural(current.length, 'resident')
            : isFull
              ? `Full · ${current.length} of ${capacity}`
              : `${current.length} of ${capacity}`}
        </span>
      </div>

      {current.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {current.map((occ) => {
            const isSource = swapSource?.id === occ.id
            return (
              <li key={occ.id} className="flex items-center gap-2.5">
                <MemberAvatar fullName={occ.member_name} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                  {occ.member_name}
                </span>
                {canManage &&
                  (isSource ? (
                    <span className="text-xs font-semibold text-brand">Swapping</span>
                  ) : swapSource ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const result = await swapResidents({
                            assignment_id_a: swapSource.id,
                            assignment_id_b: occ.id,
                          })
                          if (result.success) onSwapStart(null)
                          return result
                        })
                      }
                      className={`${SMALL} bg-brand text-brand-foreground hover:bg-brand-hover`}
                    >
                      Swap with
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Swap ${occ.member_name} with someone`}
                        onClick={() => onSwapStart(occ)}
                        className={`${SMALL} inline-flex items-center gap-1 border border-border text-foreground hover:bg-accent`}
                      >
                        <ArrowLeftRight size={12} aria-hidden="true" />
                        Swap
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Move ${occ.member_name} out`}
                        onClick={() => {
                          if (
                            !confirm(
                              `Move ${occ.member_name} out of ${room.name} as of today?\n\nThey stay in this term's history as a past resident. If this is a mistake, add them to the room again.`
                            )
                          )
                            return
                          act(() =>
                            endAssignment({
                              assignment_id: occ.id,
                              ends_on: todayLocal(),
                            })
                          )
                        }}
                        className={`${SMALL} text-destructive hover:bg-destructive/10`}
                      >
                        Move out
                      </button>
                    </>
                  ))}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Nobody lives here yet.</p>
      )}

      {past.length > 0 && (
        <ul className="mt-3 space-y-0.5 border-t border-border pt-3">
          {past.map((occ) => (
            <li key={occ.id} className="text-xs text-muted-foreground">
              {occ.member_name} · moved out {occ.ends_on ? formatDay(occ.ends_on) : ''}
            </li>
          ))}
        </ul>
      )}

      {canManage && !isFull && !swapSource && (
        <button
          type="button"
          onClick={() => setShowAssign(true)}
          className="mt-3 inline-flex items-center gap-1 self-start text-[13px] font-semibold text-brand hover:underline"
        >
          <Plus size={14} aria-hidden="true" />
          Add a resident
        </button>
      )}

      {showAssign && (
        <AssignDialog
          room={room}
          termId={termId}
          members={availableMembers}
          onAssigned={() => {
            setShowAssign(false)
            onAction()
          }}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  )
}

// ── Add a resident ─────────────────────────────────────────────────────────

function AssignDialog({
  room,
  termId,
  members,
  onAssigned,
  onClose,
}: {
  room: RoomWithOccupants
  termId: string
  members: Member[]
  onAssigned: () => void
  onClose: () => void
}) {
  const [memberId, setMemberId] = useState('')
  const [startsOn, setStartsOn] = useState(todayLocal())
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!memberId) return
    setSubmitting(true)
    setError('')
    try {
      const result = await assignRoom({
        room_id: room.id,
        member_id: memberId,
        term_id: termId,
        starts_on: startsOn,
        notes: notes.trim() || null,
      })
      if (result.success) {
        onAssigned()
      } else {
        setError(result.error ?? 'Could not add them to the room. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      title={`Add a resident to ${room.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="assign-room-form"
            disabled={submitting || !memberId}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            {submitting ? 'Adding…' : 'Add to room'}
          </button>
        </>
      }
    >
      <form id="assign-room-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="assign-member" className={FIELD_LABEL}>
            Who is moving in?
          </label>
          <select
            id="assign-member"
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            required
            className={FIELD_INPUT}
          >
            <option value="">Choose a member</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="assign-starts" className={FIELD_LABEL}>
            Move-in date
          </label>
          <input
            id="assign-starts"
            type="date"
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
            required
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label htmlFor="assign-notes" className={FIELD_LABEL}>
            Note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="assign-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            className={FIELD_INPUT}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            For example, a summer boarder on a different rate.
          </p>
        </div>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
