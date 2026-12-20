import { ArrowRight, Building2, Users } from 'lucide-react'
import Link from 'next/link'
import { PICKER_CARD_CLASS, PickerEmpty, PickerShell } from '@/components/home/picker-shell'
import { Badge } from '@/components/ui/badge'
import type { GroupPickerGroup, MyOrganization } from '@/dal/orgs'
import { chapterName, nationalShortName } from '@/lib/utils/group-names'

const ARROW_CLASS =
  'text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand motion-reduce:transition-none'

function gridClass(count: number) {
  return count >= 3
    ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
    : 'grid max-w-3xl gap-4 sm:grid-cols-2'
}

/** "Which group do you want to enter?" — one card per group the person belongs to. */
export function GroupPicker({
  parentOrgName,
  orgName,
  basePath,
  groups,
}: {
  parentOrgName: string | null
  orgName: string
  /** `/[parent]/[org]` */
  basePath: string
  groups: GroupPickerGroup[]
}) {
  const primaryName = groups.find((g) => g.isPrimary)?.name
  const shown = (g: GroupPickerGroup) => (g.isPrimary ? chapterName(orgName, g.name) : g.name)
  return (
    <PickerShell
      eyebrow={parentOrgName ? nationalShortName(parentOrgName) : null}
      title={chapterName(orgName, primaryName)}
      subtitle="Choose a group to continue."
    >
      {groups.length === 0 ? (
        <PickerEmpty>You don&apos;t belong to any groups in this organization.</PickerEmpty>
      ) : (
        <ul className={gridClass(groups.length)}>
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`${basePath}/${g.slug}/dashboard`} className={PICKER_CARD_CLASS}>
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-base font-semibold text-brand">
                    {shown(g).charAt(0)}
                  </div>
                  <ArrowRight size={18} className={ARROW_CLASS} aria-hidden="true" />
                </div>
                <div className="mt-5">
                  <p className="text-base font-semibold text-foreground">{shown(g)}</p>
                  {g.group_type && (
                    <p className="mt-0.5 text-sm capitalize text-muted-foreground">
                      {g.group_type.replaceAll('_', ' ')}
                    </p>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-6">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{g.roleName}</Badge>
                    <Badge variant="outline">{g.statusName}</Badge>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                    <Users size={13} aria-hidden="true" />
                    {g.memberCount} {g.memberCount === 1 ? 'member' : 'members'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PickerShell>
  )
}

/** "Which organization?" — shown only to people who belong to more than one. */
export function OrganizationPicker({ orgs }: { orgs: MyOrganization[] }) {
  return (
    <PickerShell
      title="Your organizations"
      subtitle={`You belong to ${orgs.length} organizations. Choose one to continue.`}
    >
      <ul className={gridClass(orgs.length)}>
        {orgs.map((org) => {
          const basePath = `/${org.parentSlug ?? org.slug}/${org.slug}`
          const href =
            org.groups.length === 1 ? `${basePath}/${org.groups[0].slug}/dashboard` : basePath
          return (
            <li key={org.id}>
              <Link href={href} className={PICKER_CARD_CLASS}>
                <div className="flex items-start justify-between">
                  {org.logoUrl ? (
                    // biome-ignore lint/performance/noImgElement: external URL, domain unknown at build time
                    <img src={org.logoUrl} alt="" className="h-11 w-11 rounded-xl object-contain" />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                      <Building2 size={20} aria-hidden="true" />
                    </div>
                  )}
                  <ArrowRight size={18} className={ARROW_CLASS} aria-hidden="true" />
                </div>
                <div className="mt-5">
                  <p className="text-base font-semibold text-foreground">
                    {chapterName(org.name, org.groups.find((g) => g.isPrimary)?.name)}
                  </p>
                  {org.parentName && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {nationalShortName(org.parentName)}
                    </p>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-6">
                  {org.groups.map((g) => (
                    <Badge key={g.slug} variant="secondary">
                      {g.isPrimary ? chapterName(org.name, g.name) : g.name}
                    </Badge>
                  ))}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </PickerShell>
  )
}
