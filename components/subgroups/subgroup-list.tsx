import {
  ChevronRight,
  GitBranch,
  Home,
  type LucideIcon,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import type { SubgroupListItem } from '@/dal/subgroups'
import { getSubgroupTypeLabel } from '@/lib/constants/labels'
import { CreateSubgroupButton } from './create-subgroup-dialog'
import { membersText, TAG, TYPE_ORDER } from './subgroup-labels'

export const TYPE_ICONS: Record<string, LucideIcon> = {
  committee: Users,
  exec_board: Shield,
  advisory_board: Shield,
  new_member_class: UserPlus,
  house_residents: Home,
  family_line: GitBranch,
  ad_hoc: Users,
}

/** All subgroups of a group, in sections by type. */
export function SubgroupList({
  subgroups,
  base,
  canManage,
  terminology,
}: {
  subgroups: SubgroupListItem[]
  base: string
  canManage: boolean
  terminology?: Record<string, string> | null
}) {
  const grouped = new Map<string, SubgroupListItem[]>()
  for (const sg of subgroups) {
    const type = sg.subgroup_type ?? 'other'
    grouped.set(type, [...(grouped.get(type) ?? []), sg])
  }
  const rank = (t: string) => {
    const i = TYPE_ORDER.indexOf(t)
    return i === -1 ? TYPE_ORDER.length : i
  }
  const sortedTypes = [...grouped.keys()].sort((a, b) => rank(a) - rank(b))

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Subgroups
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            {subgroups.length} subgroup{subgroups.length !== 1 ? 's' : ''} · The smaller teams
            inside this group, like committees and boards.
          </p>
        </div>
        {canManage && <CreateSubgroupButton />}
      </div>

      {subgroups.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-foreground">No subgroups yet</p>
          <p className="text-sm text-muted-foreground mt-0.5 max-w-md mx-auto">
            {canManage
              ? 'Create one for a committee, a board or any team that works together.'
              : 'Committees, boards and other teams show up here once they are set up.'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {sortedTypes.map((type) => {
            const items = grouped.get(type) ?? []
            return (
              <section key={type}>
                <h2 className="text-base font-semibold tracking-tight text-foreground mb-2.5">
                  {type === 'other' ? 'Other' : getSubgroupTypeLabel(type, terminology)}{' '}
                  <span className="font-normal text-muted-foreground">{items.length}</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {items.map((sg) => {
                    const Icon = TYPE_ICONS[sg.subgroup_type ?? ''] ?? Users
                    return (
                      <Link
                        key={sg.id}
                        href={`${base}/subgroups/${sg.slug}`}
                        className="group flex items-center gap-3.5 rounded-2xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-brand/40 hover:bg-accent/40"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[15px] font-semibold text-foreground">
                              {sg.name}
                            </span>
                          </div>
                          <div className="truncate text-[13px] text-muted-foreground">
                            {membersText(sg.member_count)}
                            {sg.head && ` · Led by ${sg.head.full_name}`}
                          </div>
                        </div>
                        {sg.is_private && <span className={`${TAG} shrink-0`}>Private</span>}
                        <ChevronRight
                          size={16}
                          className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        />
                      </Link>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
