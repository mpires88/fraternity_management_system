'use client'

import { GraduationCap, Hash, Mail, Phone, Shield, User } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useId, useState, useTransition } from 'react'
import { updateProfile } from '@/actions/profile/update-profile.action'
import { AwardsPanel } from '@/components/awards/awards-panel'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { ERROR_BANNER, Panel, RolePill, StatusPill, TAG } from '@/components/members/member-styles'
import { AddressCard } from '@/components/profile/address-card'
import { CampusCard } from '@/components/profile/campus-card'
import { ChangeRequestDialog } from '@/components/profile/change-request-dialog'
import { EmailChoices } from '@/components/profile/email-choices'
import { ProfilePhotoUpload } from '@/components/profile/profile-photo-upload'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import type { ChangeRequest } from '@/dal/change-requests'
import type { PersonProfile } from '@/dal/person-profile'
import type { PersonAddresses } from '@/lib/utils/addresses'
import type { Award } from '@/lib/utils/awards'
import type { CampusActivity } from '@/lib/utils/campus-activities'
import { formatDay } from '@/lib/utils/dates'

const FULL_DATE: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
const day = (iso: string) => formatDay(iso.slice(0, 10), FULL_DATE)
const LINK = 'text-[13px] font-semibold text-brand hover:underline shrink-0'

type Request = { fieldName: string; fieldLabel: string; currentValue: string | null }

export function ProfilePage({
  profile,
  groupId,
  changeRequests,
  addresses,
  activities,
  awards,
  today,
}: {
  profile: PersonProfile
  groupId: string
  changeRequests: ChangeRequest[]
  addresses: PersonAddresses
  activities: CampusActivity[]
  awards: Award[]
  /** YYYY-MM-DD in the viewer's zone */
  today: string
}) {
  const [crDialog, setCrDialog] = useState<Request | null>(null)
  const [error, setError] = useState('')

  const pendingCRs = new Set(
    changeRequests.filter((cr) => cr.status === 'pending').map((cr) => cr.field_name)
  )
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const pathname = usePathname()

  function save(fields: Record<string, unknown>) {
    setError('')
    startTransition(async () => {
      const result = await updateProfile(fields)
      if (result.success) router.refresh()
      else setError(result.error ?? 'Could not save. Please try again.')
    })
  }

  const formalName =
    [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(' ') ||
    profile.full_name
  const role = profile.membership.role_type
  const status = profile.membership.status_definition
  const goesBy =
    profile.preferred_name && profile.preferred_name !== profile.first_name
      ? profile.preferred_name
      : null
  const ask = (fieldName: string, fieldLabel: string, currentValue: string | null) =>
    setCrDialog({ fieldName, fieldLabel, currentValue })

  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="mb-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          My profile
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          What the people in your groups see about you. Some of it you can change yourself.
        </p>
        <Link href={`${pathname}/standing`} className={`${PILL} ${PILL_QUIET} mt-3`}>
          My standing
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-card p-6">
        <ProfilePhotoUpload
          personId={profile.id}
          currentPhoto={profile.profile_photo}
          fullName={profile.full_name}
          onUploaded={(url) => save({ profile_photo: url })}
          onError={setError}
        />
        <div className="min-w-0 flex-1">
          <p className="text-2xl leading-tight font-semibold tracking-tight text-foreground">
            {profile.full_name}
          </p>
          {(goesBy || profile.nickname) && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[goesBy && `Goes by ${goesBy}`, profile.nickname && `“${profile.nickname}”`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {role && <RolePill name={role.name} color={role.color} />}
            {status && status.slug !== 'active' && (
              <StatusPill name={status.name} color={status.color} />
            )}
            {profile.member_number && <span className={TAG}>#{profile.member_number}</span>}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className={`${ERROR_BANNER} mb-5`}>
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title="About you">
            <p className="-mt-2 mb-4 text-sm text-muted-foreground">
              You can change these any time.
            </p>
            <div className="divide-y divide-border">
              <EditableField
                label="Goes by"
                hint="The first name people call you, if it differs from your legal one."
                icon={<User size={15} />}
                value={profile.preferred_name}
                onSave={(v) => save({ preferred_name: v || null })}
                saving={isPending}
              />
              <EditableField
                label="Nickname"
                icon={<User size={15} />}
                value={profile.nickname}
                onSave={(v) => save({ nickname: v || null })}
                saving={isPending}
              />
              <EditableField
                label="Personal email"
                icon={<Mail size={15} />}
                value={profile.personal_email}
                onSave={(v) => save({ personal_email: v || null })}
                saving={isPending}
                type="email"
              />
              <div className="py-4">
                <EmailChoices emails={profile} onChange={save} disabled={isPending} />
              </div>
              <EditableField
                label="Phone"
                icon={<Phone size={15} />}
                value={profile.phone}
                onSave={(v) => save({ phone: v || null })}
                saving={isPending}
                type="tel"
              />
              <EditableField
                label="Bio"
                hint="A few lines about you."
                icon={<User size={15} />}
                value={profile.bio}
                onSave={(v) => save({ bio: v || null })}
                saving={isPending}
                multiline
              />
            </div>
          </Panel>

          <AwardsPanel awards={awards} />

          <CampusCard activities={activities} editable today={today} />

          <AddressCard personId={profile.id} addresses={addresses} editable />

          <Panel title="Records your officers keep">
            <p className="-mt-2 mb-4 text-sm text-muted-foreground">
              You cannot change these yourself. Ask for a change and an officer will review it.
            </p>
            <div className="divide-y divide-border">
              <RecordField label="Full name" icon={<User size={15} />} value={formalName} />
              <RecordField
                label="School email"
                fieldName="school_email"
                icon={<Mail size={15} />}
                value={profile.school_email}
                pending={pendingCRs.has('school_email')}
                onRequest={ask}
              />
              <RecordField
                label="Class of"
                fieldName="expected_grad_year"
                icon={<GraduationCap size={15} />}
                value={profile.expected_grad_year ? String(profile.expected_grad_year) : null}
                pending={pendingCRs.has('expected_grad_year')}
                onRequest={ask}
              />
              <RecordField
                label="Major"
                fieldName="major"
                icon={<GraduationCap size={15} />}
                value={profile.major}
                pending={pendingCRs.has('major')}
                onRequest={ask}
              />
              {profile.member_number && (
                <RecordField
                  label="Member number"
                  icon={<Hash size={15} />}
                  value={`#${profile.member_number}`}
                />
              )}
              {profile.bid_date && (
                <RecordField
                  label="Bid accepted"
                  icon={<Hash size={15} />}
                  value={day(profile.bid_date)}
                />
              )}
              {profile.initiation_date && (
                <RecordField
                  label="Initiated"
                  icon={<Shield size={15} />}
                  value={day(profile.initiation_date)}
                />
              )}
            </div>
          </Panel>

          {crDialog && (
            <ChangeRequestDialog
              fieldName={crDialog.fieldName}
              fieldLabel={crDialog.fieldLabel}
              currentValue={crDialog.currentValue}
              groupId={groupId}
              onClose={() => setCrDialog(null)}
            />
          )}
        </div>

        <div className="space-y-5">
          <Panel title="In this group">
            <dl className="space-y-3 text-sm">
              <Fact label="Role" value={role?.name} />
              <Fact label="Status" value={status?.name} />
              <Fact
                label="Member since"
                value={profile.membership.joined_at ? day(profile.membership.joined_at) : undefined}
              />
            </dl>
          </Panel>

          {(profile.big || profile.littles.length > 0) && (
            <Panel
              title="Family"
              aside={profile.family_line && <span className={TAG}>{profile.family_line.name}</span>}
            >
              <ul className="space-y-3">
                {profile.big && (
                  <Relative
                    label="Big"
                    name={profile.big.full_name}
                    photo={profile.big.profile_photo}
                  />
                )}
                {profile.littles.map((l) => (
                  <Relative key={l.id} label="Little" name={l.full_name} photo={l.profile_photo} />
                ))}
              </ul>
            </Panel>
          )}

          {profile.positions.length > 0 && (
            <Panel title="Positions held">
              <ul className="-my-2.5 divide-y divide-border">
                {profile.positions.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm font-medium text-foreground">
                      {p.title}
                      {p.is_acting && (
                        <span className="ml-1.5 font-normal text-muted-foreground">(acting)</span>
                      )}
                    </span>
                    <span className={TAG}>{p.term_name}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  )
}

function Relative({ label, name, photo }: { label: string; name: string; photo: string | null }) {
  return (
    <li className="flex items-center gap-3">
      <MemberAvatar src={photo} fullName={name} size="md" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{name}</p>
      </div>
    </li>
  )
}

function IconTile({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
    >
      {children}
    </span>
  )
}

const NOT_SET = <span className="font-normal text-muted-foreground">Not set</span>

function EditableField({
  label,
  hint,
  icon,
  value,
  onSave,
  saving,
  type = 'text',
  multiline = false,
}: {
  label: string
  hint?: string
  icon: ReactNode
  value: string | null
  onSave: (val: string) => void
  saving: boolean
  type?: string
  multiline?: boolean
}) {
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ?? '')

  function handleSave() {
    if (draft !== (value ?? '')) onSave(draft)
    setEditing(false)
  }

  function handleCancel() {
    setDraft(value ?? '')
    setEditing(false)
  }

  if (editing) {
    return (
      <form
        className="space-y-2 py-3.5 first:pt-0 last:pb-0"
        onSubmit={(e) => {
          e.preventDefault()
          handleSave()
        }}
      >
        <label htmlFor={id} className="block text-[13px] font-semibold text-foreground">
          {label}
        </label>
        {multiline ? (
          <textarea
            id={id}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className={`${FIELD_INPUT} resize-none`}
            ref={(el) => el?.focus()}
          />
        ) : (
          <input
            id={id}
            type={type}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className={FIELD_INPUT}
            ref={(el) => el?.focus()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') handleCancel()
            }}
          />
        )}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={saving}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            Save
          </button>
          <button type="button" onClick={handleCancel} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
      <IconTile>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="break-words whitespace-pre-wrap text-sm font-medium text-foreground">
          {value || NOT_SET}
        </p>
      </div>
      <button
        type="button"
        aria-label={`${value ? 'Change' : 'Add'} ${label.toLowerCase()}`}
        onClick={() => {
          setDraft(value ?? '')
          setEditing(true)
        }}
        className={`${LINK} mt-1.5`}
      >
        {value ? 'Change' : 'Add'}
      </button>
    </div>
  )
}

/** A value only officers can change; with `fieldName`, the member can ask. */
function RecordField({
  label,
  fieldName,
  icon,
  value,
  pending = false,
  onRequest,
}: {
  label: string
  fieldName?: string
  icon: ReactNode
  value: string | null
  pending?: boolean
  onRequest?: (fieldName: string, label: string, currentValue: string | null) => void
}) {
  return (
    <div className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
      <IconTile>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="break-words text-sm font-medium text-foreground">{value || NOT_SET}</p>
      </div>
      {pending ? (
        <span className="mt-1 shrink-0 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-warning">
          Waiting for an officer
        </span>
      ) : (
        fieldName &&
        onRequest && (
          <button
            type="button"
            aria-label={`Ask to change ${label.toLowerCase()}`}
            onClick={() => onRequest(fieldName, label, value)}
            className={`${LINK} mt-1.5`}
          >
            Ask to change
          </button>
        )
      )}
    </div>
  )
}
