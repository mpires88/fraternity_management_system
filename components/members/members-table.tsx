'use client'

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  GitBranch,
  Inbox,
  Mail,
  Search,
  Send,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { MemberRow } from '@/dal/members'
import { hasSignedIn, loginNote, type MemberLogin } from '@/lib/utils/member-invites'
import { EmailInvitesDialog } from './email-invites-dialog'
import { InviteMemberButton, type RoleOption } from './invite-member-dialog'
import { membersText, RolePill, StatusPill } from './member-styles'
import { SendInviteDialog } from './send-invite-dialog'

type SortKey = 'name' | 'number' | 'role' | 'status' | 'email'
type SortDir = 'asc' | 'desc'

const FILTER =
  'rounded-full px-3 py-1 text-[13px] font-semibold whitespace-nowrap transition-colors'

/** The group's roster: search, filter by role, sort, open a profile. */
export function MembersTable({
  members,
  base,
  canInvite,
  roleTypes,
  logins = [],
  joinRequests = 0,
  canEmailInvites = false,
}: {
  members: MemberRow[]
  base: string
  canInvite: boolean
  roleTypes: RoleOption[]
  /** each member's sign-in state; only the group's admins are given it */
  logins?: MemberLogin[]
  /** requests to join that are waiting for an admin */
  joinRequests?: number
  /** the platform admin has invite emails on and the site can send */
  canEmailInvites?: boolean
}) {
  const [search, setSearch] = useState('')
  const [notSignedInOnly, setNotSignedInOnly] = useState(false)
  const [inviting, setInviting] = useState<MemberRow | null>(null)
  const [emailing, setEmailing] = useState(false)
  const loginOf = useMemo(() => new Map(logins.map((l) => [l.person_id, l])), [logins])
  const notSignedIn = useMemo(
    () =>
      new Set(members.filter((m) => !hasSignedIn(loginOf.get(m.person_id))).map((m) => m.person_id))
        .size,
    [members, loginOf]
  )
  const [roleId, setRoleId] = useState<string | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  // Roles that someone actually holds, in the order they first appear
  const roles = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; count: number }>()
    for (const m of members) {
      const r = seen.get(m.role_type.id)
      if (r) r.count += 1
      else seen.set(m.role_type.id, { id: m.role_type.id, name: m.role_type.name, count: 1 })
    }
    return [...seen.values()].sort((a, b) => b.count - a.count)
  }, [members])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => {
      if (roleId && m.role_type.id !== roleId) return false
      if (notSignedInOnly && hasSignedIn(loginOf.get(m.person_id))) return false
      if (!q) return true
      return (
        m.person.full_name.toLowerCase().includes(q) ||
        m.person.nickname?.toLowerCase().includes(q) ||
        m.person.member_number?.toLowerCase().includes(q) ||
        m.person.school_email.toLowerCase().includes(q) ||
        m.role_type.name.toLowerCase().includes(q) ||
        m.status_definition.name.toLowerCase().includes(q)
      )
    })
  }, [members, search, roleId, notSignedInOnly, loginOf])

  const sorted = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      let av: string | number = ''
      let bv: string | number = ''
      switch (sortKey) {
        case 'name':
          av = a.person.full_name.toLowerCase()
          bv = b.person.full_name.toLowerCase()
          break
        case 'number':
          av = parseInt(a.person.member_number ?? '0', 10) || 0
          bv = parseInt(b.person.member_number ?? '0', 10) || 0
          break
        case 'role':
          av = a.role_type.name.toLowerCase()
          bv = b.role_type.name.toLowerCase()
          break
        case 'status':
          av = a.status_definition.name.toLowerCase()
          bv = b.status_definition.name.toLowerCase()
          break
        case 'email':
          av = (a.chapter_email ?? a.person.school_email).toLowerCase()
          bv = (b.chapter_email ?? b.person.school_email).toLowerCase()
          break
      }
      if (av < bv) return -1 * dir
      if (av > bv) return 1 * dir
      return 0
    })
  }, [filtered, sortKey, sortDir])

  const narrowed = search.trim() !== '' || roleId !== null || notSignedInOnly
  const sortProps = { current: sortKey, dir: sortDir, onSort: toggleSort }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Members
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {membersText(members.length)} · Select someone to see their profile.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`${base}/members/family-lines`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
            <GitBranch size={14} aria-hidden="true" />
            Family lines
          </Link>
          <Link href={`${base}/members/awards`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
            <Award size={14} aria-hidden="true" />
            Awards
          </Link>
          {canInvite && (
            <Link href={`${base}/members/requests`} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
              <Inbox size={14} aria-hidden="true" />
              Requests to join
              {joinRequests > 0 && (
                <span className="rounded-full bg-brand px-1.5 text-[11px] leading-5 font-semibold text-brand-foreground tabular-nums">
                  {joinRequests}
                </span>
              )}
            </Link>
          )}
          {canInvite && <InviteMemberButton roleTypes={roleTypes} />}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label="Search members"
            placeholder="Search name, number or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full border border-border bg-card py-2 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
        {roles.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={roleId === null}
              onClick={() => setRoleId(null)}
              className={`${FILTER} ${roleId === null ? 'bg-brand/10 text-brand' : 'text-muted-foreground hover:bg-accent'}`}
            >
              Everyone
            </button>
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={roleId === r.id}
                onClick={() => setRoleId(roleId === r.id ? null : r.id)}
                className={`${FILTER} ${roleId === r.id ? 'bg-brand/10 text-brand' : 'text-muted-foreground hover:bg-accent'}`}
              >
                {r.name} <span className="font-normal opacity-70">{r.count}</span>
              </button>
            ))}
          </div>
        )}
        {canInvite && notSignedIn > 0 && (
          <button
            type="button"
            aria-pressed={notSignedInOnly}
            onClick={() => setNotSignedInOnly(!notSignedInOnly)}
            className={`${FILTER} ${notSignedInOnly ? 'bg-warning/15 text-foreground' : 'text-muted-foreground hover:bg-accent'}`}
          >
            Has not signed in <span className="font-normal opacity-70">{notSignedIn}</span>
          </button>
        )}
        {canInvite && canEmailInvites && notSignedIn > 0 && (
          <button
            type="button"
            onClick={() => setEmailing(true)}
            className={`${PILL} ${PILL_QUIET} h-8 gap-1.5 px-3 text-[13px]`}
          >
            <Mail size={13} aria-hidden="true" />
            Email invites
          </button>
        )}
        {narrowed && (
          <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
            Showing {sorted.length} of {members.length}
          </span>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="font-semibold text-foreground">
            {narrowed ? 'Nobody matches' : 'No members yet'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {narrowed
              ? 'Try a different search or pick another role.'
              : canInvite
                ? 'Invite the first member to get started.'
                : 'Members will show here once they are added.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <SortHeader label="Name" sortKey="name" {...sortProps} />
                <SortHeader
                  label="Number"
                  sortKey="number"
                  className="hidden w-28 md:table-cell"
                  {...sortProps}
                />
                <SortHeader label="Role" sortKey="role" {...sortProps} />
                <SortHeader
                  label="Status"
                  sortKey="status"
                  className="hidden md:table-cell"
                  {...sortProps}
                />
                <SortHeader
                  label="Email"
                  sortKey="email"
                  className="hidden md:table-cell"
                  {...sortProps}
                />
                {canInvite && notSignedIn > 0 && (
                  <th className="px-3 py-2.5">
                    <span className="sr-only">Invite</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sorted.map((m) => (
                <tr key={m.id} className="group transition-colors hover:bg-accent/50">
                  <td className="px-5 py-3">
                    <Link
                      href={`${base}/members/${m.person_id}`}
                      className="flex items-center gap-3"
                    >
                      <MemberAvatar
                        src={m.person.profile_photo}
                        fullName={m.person.full_name}
                        firstName={m.person.first_name}
                        lastName={m.person.last_name}
                        size="md"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-foreground transition-colors group-hover:text-brand">
                          {m.person.full_name}
                        </span>
                        {m.person.nickname && (
                          <span className="block text-xs text-muted-foreground">
                            &ldquo;{m.person.nickname}&rdquo;
                          </span>
                        )}
                        {canInvite && loginNote(loginOf.get(m.person_id)) && (
                          <span className="block text-xs font-medium text-warning">
                            {loginNote(loginOf.get(m.person_id))}
                          </span>
                        )}
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-5 py-3 text-muted-foreground tabular-nums md:table-cell">
                    {m.person.member_number ? `#${m.person.member_number}` : ''}
                  </td>
                  <td className="px-5 py-3">
                    <RolePill name={m.role_type.name} color={m.role_type.color} />
                  </td>
                  <td className="hidden px-5 py-3 md:table-cell">
                    <StatusPill name={m.status_definition.name} color={m.status_definition.color} />
                  </td>
                  <td className="hidden px-5 py-3 text-[13px] text-muted-foreground md:table-cell">
                    {m.chapter_email ?? m.person.school_email}
                  </td>
                  {canInvite && notSignedIn > 0 && (
                    <td className="px-3 py-3 text-right">
                      {!hasSignedIn(loginOf.get(m.person_id)) && (
                        <button
                          type="button"
                          onClick={() => setInviting(m)}
                          className={`${PILL} ${PILL_QUIET} h-8 gap-1.5 px-3 text-[13px] whitespace-nowrap`}
                        >
                          <Send size={13} aria-hidden="true" />
                          <span className="max-md:sr-only">Invite link</span>
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {inviting && (
        <SendInviteDialog
          person={inviting.person}
          hasOpenInvite={loginOf.get(inviting.person_id)?.invite_expires_at != null}
          canEmail={canEmailInvites}
          onClose={() => setInviting(null)}
        />
      )}
      {emailing && (
        <EmailInvitesDialog
          people={[
            // one row per person, whatever number of roles they hold
            ...new Map(
              members
                .filter((m) => !hasSignedIn(loginOf.get(m.person_id)))
                .map((m) => [m.person_id, m.person])
            ).values(),
          ]}
          logins={loginOf}
          onClose={() => setEmailing(false)}
        />
      )}
    </div>
  )
}

function SortHeader({
  label,
  sortKey,
  current,
  dir,
  onSort,
  className = '',
}: {
  label: string
  sortKey: SortKey
  current: SortKey
  dir: SortDir
  onSort: (key: SortKey) => void
  className?: string
}) {
  const isActive = current === sortKey
  return (
    <th
      className={`text-left px-5 py-2.5 ${className}`}
      aria-sort={isActive ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`flex items-center gap-1 text-xs font-semibold transition-colors hover:text-foreground ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        {label}
        {isActive ? (
          dir === 'asc' ? (
            <ArrowUp size={12} aria-hidden="true" />
          ) : (
            <ArrowDown size={12} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown size={12} className="opacity-30" aria-hidden="true" />
        )}
      </button>
    </th>
  )
}
