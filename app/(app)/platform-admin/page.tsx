import { Building, Building2, Layers, Users } from 'lucide-react'
import Link from 'next/link'
import { PA_PANEL, PageHeader } from '@/components/platform-admin/pa-ui'
import { getPlatformStats, listParentOrgs } from '@/dal/platform-admin'
import { getLabel, ORG_TYPE_LABELS } from '@/lib/constants/labels'
import { createClient } from '@/lib/supabase/server'

export default async function PlatformAdminPage() {
  const supabase = await createClient()
  const [stats, recentOrgs] = await Promise.all([
    getPlatformStats(supabase),
    listParentOrgs(supabase),
  ])

  const statCards = [
    { label: 'Nationals', value: stats.parentOrgs, icon: Building2 },
    { label: 'Chapters', value: stats.organizations, icon: Building },
    { label: 'Groups', value: stats.groups, icon: Layers },
    { label: 'People', value: stats.persons, icon: Users },
  ]

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" description="Everything on the platform, at a glance." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className={`${PA_PANEL} flex items-center gap-3 p-4`}>
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"
            >
              <s.icon size={18} />
            </span>
            <div>
              <p className="text-[13px] text-muted-foreground">{s.label}</p>
              <p className="text-2xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">
                {s.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Nationals</h2>
          <Link
            href="/platform-admin/national-orgs"
            className="text-sm font-medium text-brand hover:underline"
          >
            See all {recentOrgs.length}
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recentOrgs.slice(0, 6).map((org) => (
            <Link
              key={org.id}
              href={`/platform-admin/national-orgs/${org.id}`}
              className={`${PA_PANEL} flex items-center gap-3 p-4 transition-colors hover:border-brand/40`}
            >
              <span
                aria-hidden="true"
                className="h-9 w-9 shrink-0 rounded-xl border border-border bg-muted"
                style={org.primary_color ? { backgroundColor: org.primary_color } : undefined}
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {org.name}
                </span>
                <span className="block text-xs text-muted-foreground first-letter:uppercase">
                  {org.abbreviation && `${org.abbreviation} · `}
                  {getLabel(ORG_TYPE_LABELS, org.org_type)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
