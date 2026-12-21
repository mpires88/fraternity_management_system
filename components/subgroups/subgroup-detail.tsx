import { ArrowLeft, Crown, Users } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { SubgroupDetail } from '@/dal/subgroups'
import { getSubgroupTypeLabel } from '@/lib/constants/labels'
import { isBoard } from '@/lib/utils/subgroups'
import {
  ArchiveSubgroupButton,
  RenameSubgroupButton,
  RestoreSubgroupButton,
  SeatedOfficesCard,
  VotingToggle,
} from './subgroup-admin-actions'
import { MEMBERSHIP_HELP, MEMBERSHIP_LABELS, membersText, TAG } from './subgroup-labels'
import { TYPE_ICONS } from './subgroup-list'
import { AddSubgroupMemberButton, RemoveSubgroupMemberButton } from './subgroup-member-manager'

type RosterPerson = { person_id: string; full_name: string }

/** One subgroup: who is in it, who leads it and how people get in. */
export function SubgroupDetailView({
  subgroup,
  base,
  canManage,
  canAdmin,
  roster,
  positions,
  terminology,
}: {
  subgroup: SubgroupDetail
  base: string
  /** May change the member list: an admin, or the office that leads it. */
  canManage: boolean
  /** A group admin: rename, archive, seat offices, set who votes. */
  canAdmin: boolean
  roster: RosterPerson[]
  positions: { id: string; title: string }[]
  terminology?: Record<string, string> | null
}) {
  const existingMemberIds = subgroup.members.map((m) => m.person_id)
  const board = isBoard(subgroup.subgroup_type)
  const isArchived = subgroup.archived_at !== null
  const everyone = [...subgroup.office_members, ...subgroup.members]
  const votingCount =
    subgroup.office_members.length + subgroup.members.filter((m) => m.is_voting).length
  // Heads first, then everyone else in the order the list came in.
  const members = [
    ...subgroup.members.filter((m) => m.role === 'head'),
    ...subgroup.members.filter((m) => m.role !== 'head'),
  ]
  const Icon = TYPE_ICONS[subgroup.subgroup_type ?? ''] ?? Users
  const typeLabel = subgroup.subgroup_type
    ? getSubgroupTypeLabel(subgroup.subgroup_type, terminology)
    : 'Other'
  const membership = subgroup.membership_type ?? 'appointed'

  return (
    <div>
      <Link
        href={`${base}/subgroups`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-5 transition-colors"
      >
        <ArrowLeft size={15} />
        All subgroups
      </Link>

      <div className="flex items-start gap-4 mb-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <Icon size={22} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {subgroup.name}
            </h1>
            {subgroup.is_locked && <span className={TAG}>Permanent</span>}
            {isArchived && <span className={TAG}>Archived</span>}
            {subgroup.is_private && <span className={TAG}>Private</span>}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {typeLabel} · {membersText(subgroup.member_count)}
            {board && everyone.length > 0 && `, ${votingCount} voting`}
          </p>
        </div>
        {canAdmin && (
          <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2 max-md:hidden">
            {isArchived ? (
              <RestoreSubgroupButton subgroupId={subgroup.id} name={subgroup.name} />
            ) : (
              <>
                <RenameSubgroupButton subgroupId={subgroup.id} name={subgroup.name} />
                {!subgroup.is_locked && (
                  <ArchiveSubgroupButton subgroupId={subgroup.id} name={subgroup.name} />
                )}
              </>
            )}
          </div>
        )}
      </div>

      {isArchived && (
        <div className="mb-5 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          This subgroup is archived. Its members and history are kept, and it cannot be chosen for
          anything new{canAdmin ? '. Bring it back to use it again.' : '.'}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <section className="lg:col-span-2 rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 md:px-5 border-b border-border">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Members <span className="font-normal text-muted-foreground">{everyone.length}</span>
            </h2>
            {canManage && !isArchived && (
              <AddSubgroupMemberButton
                subgroupId={subgroup.id}
                roster={roster}
                existingMemberIds={existingMemberIds}
              />
            )}
          </div>
          {everyone.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[15px] font-semibold text-foreground">Nobody here yet</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {canManage
                  ? subgroup.subgroup_type === 'exec_board'
                    ? 'Tick the offices that sit on it, or add someone by hand.'
                    : 'Add the first member to get this subgroup going.'
                  : 'Members show up here once they are added.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {subgroup.office_members.map((m) => (
                <li key={m.person_id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                  <Link
                    href={`${base}/members/${m.person_id}`}
                    className="group flex min-w-0 flex-1 items-center gap-3"
                  >
                    <MemberAvatar src={m.profile_photo} fullName={m.full_name} size="md" />
                    <p className="truncate text-sm font-semibold text-foreground group-hover:text-brand transition-colors">
                      {m.full_name}
                    </p>
                  </Link>
                  <span className={`${TAG} shrink-0`}>By office</span>
                  {board && (
                    <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand">
                      Voting
                    </span>
                  )}
                </li>
              ))}
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                  <Link
                    href={`${base}/members/${m.person_id}`}
                    className="group flex min-w-0 flex-1 items-center gap-3"
                  >
                    <MemberAvatar src={m.profile_photo} fullName={m.full_name} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground group-hover:text-brand transition-colors">
                        {m.full_name}
                      </p>
                      {m.nickname && (
                        <p className="truncate text-[13px] text-muted-foreground">
                          &ldquo;{m.nickname}&rdquo;
                        </p>
                      )}
                    </div>
                  </Link>
                  {m.role === 'head' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand">
                      <Crown size={12} />
                      Leads it
                    </span>
                  )}
                  {m.via_position && <span className={`${TAG} shrink-0`}>By office</span>}
                  {board && canAdmin && !isArchived && !m.via_position && (
                    <span className="max-md:hidden">
                      <VotingToggle
                        membershipId={m.id}
                        fullName={m.full_name}
                        isVoting={m.is_voting}
                      />
                    </span>
                  )}
                  {board && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.is_voting ? 'bg-brand/10 text-brand' : 'bg-muted text-muted-foreground'} ${canAdmin && !isArchived && !m.via_position ? 'md:hidden' : ''}`}
                    >
                      {m.is_voting ? 'Voting' : 'Non-voting'}
                    </span>
                  )}
                  {m.join_type && m.role !== 'head' && !board && (
                    <span className={`${TAG} shrink-0 max-sm:hidden`}>
                      {MEMBERSHIP_LABELS[m.join_type] ?? m.join_type.replace(/_/g, ' ')}
                    </span>
                  )}
                  {canManage && !isArchived && (
                    <RemoveSubgroupMemberButton
                      member={{ id: m.id, person_id: m.person_id, full_name: m.full_name }}
                      subgroupName={subgroup.name}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-5">
          {canAdmin && !isArchived && (
            <div className="max-md:hidden">
              <SeatedOfficesCard
                subgroupId={subgroup.id}
                positions={positions}
                seatedIds={subgroup.seated_positions.map((p) => p.position_id)}
                board={board}
              />
            </div>
          )}
          {!canAdmin && subgroup.seated_positions.length > 0 && (
            <section className="rounded-2xl border border-border bg-card px-5 py-4">
              <h2 className="text-base font-semibold tracking-tight text-foreground mb-1">
                Members by office
              </h2>
              <p className="text-sm text-muted-foreground">
                {subgroup.seated_positions.map((p) => p.title).join(', ')}
              </p>
            </section>
          )}
          <section className="rounded-2xl border border-border bg-card px-5 py-4">
            <h2 className="text-base font-semibold tracking-tight text-foreground mb-3">
              Who leads it
            </h2>
            {subgroup.head ? (
              <Link
                href={`${base}/members/${subgroup.head.person_id}`}
                className="group flex items-center gap-3"
              >
                <MemberAvatar fullName={subgroup.head.full_name} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-brand transition-colors">
                    {subgroup.head.full_name}
                  </p>
                  {subgroup.head_position_title && (
                    <p className="truncate text-[13px] text-muted-foreground">
                      {subgroup.head_position_title}
                    </p>
                  )}
                </div>
              </Link>
            ) : (
              <p className="text-sm text-muted-foreground">
                {subgroup.head_position_title
                  ? `Whoever holds ${subgroup.head_position_title}. Nobody does right now.`
                  : 'Nobody is set as the lead.'}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card px-5 py-4">
            <h2 className="text-base font-semibold tracking-tight text-foreground mb-3">About</h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-[13px] text-muted-foreground">Kind</dt>
                <dd className="font-medium text-foreground">{typeLabel}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted-foreground">How people get in</dt>
                <dd className="font-medium text-foreground">
                  {membership === 'automatic'
                    ? 'By office, or added by an admin'
                    : (MEMBERSHIP_LABELS[membership] ?? membership.replace(/_/g, ' '))}
                </dd>
                {MEMBERSHIP_HELP[membership] && (
                  <dd className="text-[13px] text-muted-foreground">
                    {MEMBERSHIP_HELP[membership]}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[13px] text-muted-foreground">Who can see it</dt>
                <dd className="font-medium text-foreground">
                  {subgroup.is_private ? 'Only its members' : 'Everyone in the group'}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  )
}
