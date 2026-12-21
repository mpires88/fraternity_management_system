import { ArrowLeft, Crown, Users } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { SubgroupDetail } from '@/dal/subgroups'
import { getSubgroupTypeLabel } from '@/lib/constants/labels'
import { MEMBERSHIP_HELP, MEMBERSHIP_LABELS, membersText, TAG } from './subgroup-labels'
import { TYPE_ICONS } from './subgroup-list'
import { AddSubgroupMemberButton, RemoveSubgroupMemberButton } from './subgroup-member-manager'

type RosterPerson = { person_id: string; full_name: string }

/** One subgroup: who is in it, who leads it and how people get in. */
export function SubgroupDetailView({
  subgroup,
  base,
  canManage,
  roster,
  terminology,
}: {
  subgroup: SubgroupDetail
  base: string
  canManage: boolean
  roster: RosterPerson[]
  terminology?: Record<string, string> | null
}) {
  const existingMemberIds = subgroup.members.map((m) => m.person_id)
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
            {subgroup.is_private && <span className={TAG}>Private</span>}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {typeLabel} · {membersText(subgroup.member_count)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <section className="lg:col-span-2 rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 md:px-5 border-b border-border">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Members <span className="font-normal text-muted-foreground">{members.length}</span>
            </h2>
            {canManage && (
              <AddSubgroupMemberButton
                subgroupId={subgroup.id}
                roster={roster}
                existingMemberIds={existingMemberIds}
              />
            )}
          </div>
          {members.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[15px] font-semibold text-foreground">Nobody here yet</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {canManage
                  ? 'Add the first member to get this subgroup going.'
                  : 'Members show up here once they are added.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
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
                  {m.join_type && m.role !== 'head' && (
                    <span className={`${TAG} shrink-0 max-sm:hidden`}>
                      {MEMBERSHIP_LABELS[m.join_type] ?? m.join_type.replace(/_/g, ' ')}
                    </span>
                  )}
                  {canManage && (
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
                  {MEMBERSHIP_LABELS[membership] ?? membership.replace(/_/g, ' ')}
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
