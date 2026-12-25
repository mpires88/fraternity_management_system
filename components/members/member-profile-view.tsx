import {
  ArrowLeft,
  GitBranch,
  GraduationCap,
  Hash,
  Mail,
  Pencil,
  Phone,
  Shield,
  User,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { AwardsPanel } from '@/components/awards/awards-panel'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { AddressCard } from '@/components/profile/address-card'
import { CampusCard } from '@/components/profile/campus-card'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { PersonProfile } from '@/dal/person-profile'
import type { PersonAddresses } from '@/lib/utils/addresses'
import type { Award } from '@/lib/utils/awards'
import type { CampusActivity } from '@/lib/utils/campus-activities'
import { formatDay } from '@/lib/utils/dates'
import type { LoginState } from '@/lib/utils/member-invites'
import { EditMemberButton } from './edit-member-button'
import { FamilyTree } from './family-tree'
import { ACCESS_LABELS, Panel, RolePill, StatusPill, TAG } from './member-styles'
import { SignInHelpButton } from './sign-in-help'

const FULL_DATE: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

/** "School email · Primary" or "· No longer used", so nobody writes to a dead address. */
function emailLabel(label: string, profile: PersonProfile, slot: 'school' | 'personal'): string {
  const inactive =
    slot === 'school' ? profile.school_email_inactive : profile.personal_email_inactive
  if (inactive) return `${label} · No longer used`
  return profile.primary_email === slot ? `${label} · Primary` : label
}

/** One member's profile as the rest of the group sees it. */
export function MemberProfileView({
  profile,
  base,
  isSelf,
  isAdmin,
  roleTypes,
  statusDefinitions,
  addresses,
  activities,
  awards,
  today,
  login,
  canRecover = false,
  canEmailInvites = false,
}: {
  profile: PersonProfile
  base: string
  isSelf: boolean
  isAdmin: boolean
  roleTypes: { id: string; name: string; slug: string }[]
  statusDefinitions: { id: string; name: string; slug: string; is_base: boolean }[]
  /** Null when the viewer may not see them (only the person and admins can) */
  addresses: PersonAddresses | null
  activities: CampusActivity[]
  awards: Award[]
  /** YYYY-MM-DD in the group's time zone */
  today: string
  /** the member's sign-in state; only the group's admins are given it */
  login?: { state: LoginState; hasOpenInvite: boolean } | null
  /** platform admins only: may make a sign-in recovery link */
  canRecover?: boolean
  canEmailInvites?: boolean
}) {
  const formalName =
    [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(' ') ||
    profile.full_name
  const role = profile.membership.role_type
  const status = profile.membership.status_definition
  const goesBy =
    profile.preferred_name && profile.preferred_name !== profile.first_name
      ? profile.preferred_name
      : null
  const hasDetails = !!(profile.expected_grad_year || profile.major || profile.family_line)

  return (
    <div>
      <Link
        href={`${base}/members`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-5 transition-colors"
      >
        <ArrowLeft size={14} aria-hidden="true" /> All members
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-card p-6">
        <MemberAvatar
          src={profile.profile_photo}
          fullName={profile.full_name}
          firstName={profile.first_name}
          lastName={profile.last_name}
          size="xl"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {profile.full_name}
          </h1>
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
            {profile.positions.slice(0, 2).map((p) => (
              <span key={p.id} className={TAG}>
                {p.title}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSelf && (
            <Link href={`${base}/profile`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
              <Pencil size={13} aria-hidden="true" />
              Edit my profile
            </Link>
          )}
          {(isAdmin || isSelf) && (
            <Link
              href={isSelf ? `${base}/profile/standing` : `${base}/members/${profile.id}/standing`}
              className={`${PILL} ${PILL_QUIET}`}
            >
              Standing
            </Link>
          )}
          {isAdmin && !isSelf && login && (
            <SignInHelpButton
              person={{
                id: profile.id,
                full_name: profile.full_name,
                school_email: profile.school_email,
                personal_email: profile.personal_email,
                primary_email: profile.primary_email,
                school_email_inactive: profile.school_email_inactive,
                personal_email_inactive: profile.personal_email_inactive,
              }}
              login={login}
              canRecover={canRecover}
              canEmail={canEmailInvites}
            />
          )}
          {isAdmin && !isSelf && (
            <EditMemberButton
              profile={profile}
              roleTypes={roleTypes}
              statusDefinitions={statusDefinitions}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title="Contact">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoRow icon={<User size={15} />} label="Full name" value={formalName} />
              <InfoRow
                icon={<Mail size={15} />}
                label={emailLabel('School email', profile, 'school')}
                value={profile.school_email}
                href={`mailto:${profile.school_email}`}
              />
              {profile.personal_email && profile.personal_email !== profile.school_email && (
                <InfoRow
                  icon={<Mail size={15} />}
                  label={emailLabel('Personal email', profile, 'personal')}
                  value={profile.personal_email}
                  href={`mailto:${profile.personal_email}`}
                />
              )}
              {profile.phone && (
                <InfoRow
                  icon={<Phone size={15} />}
                  label="Phone"
                  value={formatPhone(profile.phone)}
                  href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}
                />
              )}
            </div>
          </Panel>

          <AwardsPanel awards={awards} />

          <CampusCard activities={activities} editable={isSelf} today={today} />

          {addresses && <AddressCard personId={profile.id} addresses={addresses} editable />}

          {profile.emergency_contact && (
            <Panel
              title="Emergency contact"
              aside={
                profile.emergency_contact.relationship && (
                  <span className={`${TAG} capitalize`}>
                    {profile.emergency_contact.relationship.replaceAll('_', ' ')}
                  </span>
                )
              }
            >
              <Link
                href={`${base}/members/${profile.emergency_contact.id}`}
                className="group inline-flex items-center gap-3"
              >
                <MemberAvatar fullName={profile.emergency_contact.full_name} size="md" />
                <span>
                  <span className="block text-sm font-semibold text-foreground transition-colors group-hover:text-brand">
                    {profile.emergency_contact.full_name}
                  </span>
                  {profile.emergency_contact.phone && (
                    <span className="block text-xs text-muted-foreground">
                      {formatPhone(profile.emergency_contact.phone)}
                    </span>
                  )}
                </span>
              </Link>
            </Panel>
          )}

          {hasDetails && (
            <Panel title="School and family">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {profile.expected_grad_year && (
                  <InfoRow
                    icon={<GraduationCap size={15} />}
                    label="Class of"
                    value={String(profile.expected_grad_year)}
                  />
                )}
                {profile.major && (
                  <InfoRow icon={<GraduationCap size={15} />} label="Major" value={profile.major} />
                )}
                {profile.family_line && (
                  <InfoRow
                    icon={<GitBranch size={15} />}
                    label="Family line"
                    value={profile.family_line.name}
                  />
                )}
              </div>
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

          {profile.bio && (
            <Panel title="About">
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{profile.bio}</p>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <MemberTimeline profile={profile} today={today} />

          <FamilyTree
            profile={profile}
            base={base}
            familyLineName={profile.family_line?.name ?? null}
          />

          <Panel title="In this group">
            <dl className="space-y-3 text-sm">
              <Fact label="Role" value={role?.name} />
              <Fact label="Status" value={status?.name} />
              <Fact
                label="What they can do"
                value={role ? (ACCESS_LABELS[role.access_level] ?? role.access_level) : undefined}
              />
              <Fact
                label="Member number"
                value={profile.member_number ? `#${profile.member_number}` : undefined}
              />
            </dl>
          </Panel>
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

function MemberTimeline({ profile, today }: { profile: PersonProfile; today: string }) {
  type TimelineEvent = {
    date: string
    label: string
    detail?: string
    /** Graduation is a year, not a day */
    yearOnly?: boolean
    icon: ReactNode
    color: string
  }

  const events: TimelineEvent[] = []

  if (profile.membership.joined_at) {
    events.push({
      date: profile.membership.joined_at.slice(0, 10),
      label: 'Joined',
      detail: profile.family_line?.name,
      icon: <Users size={13} />,
      color: 'text-info bg-info/10',
    })
  }

  if (profile.bid_date) {
    events.push({
      date: profile.bid_date.slice(0, 10),
      label: 'Bid accepted',
      icon: <Hash size={13} />,
      color: 'text-brand bg-brand/10',
    })
  }

  if (profile.initiation_date) {
    events.push({
      date: profile.initiation_date.slice(0, 10),
      label: 'Initiated',
      detail: profile.member_number ? `Member #${profile.member_number}` : undefined,
      icon: <Shield size={13} />,
      color: 'text-success bg-success/10',
    })
  }

  if (profile.expected_grad_year) {
    const gradDate = `${profile.expected_grad_year}-05-31`
    const isPast = gradDate < today
    events.push({
      date: gradDate,
      label: isPast ? 'Graduated' : 'Expected to graduate',
      yearOnly: true,
      icon: <GraduationCap size={13} />,
      color: isPast ? 'text-muted-foreground bg-muted' : 'text-warning bg-warning/10',
    })
  }

  events.sort((a, b) => a.date.localeCompare(b.date))

  if (events.length === 0) return null

  return (
    <Panel title="Timeline">
      <ol>
        {events.map((event, i) => (
          <li key={`${event.date}-${event.label}`} className="flex gap-3 pb-5 last:pb-0">
            <div className="flex flex-col items-center" aria-hidden="true">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${event.color}`}
              >
                {event.icon}
              </div>
              {i < events.length - 1 && <div className="mt-1 w-px flex-1 bg-border" />}
            </div>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-foreground">{event.label}</p>
              {event.detail && <p className="text-xs text-muted-foreground">{event.detail}</p>}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {event.yearOnly
                  ? `Class of ${event.date.slice(0, 4)}`
                  : formatDay(event.date, FULL_DATE)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function InfoRow({
  icon,
  label,
  value,
  href,
}: {
  icon: ReactNode
  label: string
  value: string
  href?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        {href ? (
          <a
            href={href}
            className="block break-words text-sm font-medium text-foreground hover:text-brand"
          >
            {value}
          </a>
        ) : (
          <p className="break-words text-sm font-medium text-foreground">{value}</p>
        )}
      </div>
    </div>
  )
}

function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, '')
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
  return raw
}
