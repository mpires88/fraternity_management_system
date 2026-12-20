import Link from 'next/link'
import { EmptyCard, PA_PANEL, PageHeader } from '@/components/platform-admin/pa-ui'
import { listParentOrgs } from '@/dal/platform-admin'
import { getLabel, ORG_TYPE_LABELS } from '@/lib/constants/labels'
import { createClient } from '@/lib/supabase/server'

export default async function NationalOrgsPage() {
  const supabase = await createClient()
  const orgs = await listParentOrgs(supabase)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nationals"
        description={`${orgs.length} national ${orgs.length === 1 ? 'organization' : 'organizations'}. Open one to change its name, colors and defaults.`}
      />

      {orgs.length === 0 ? (
        <EmptyCard title="No nationals yet" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orgs.map((org) => (
            <Link
              key={org.id}
              href={`/platform-admin/national-orgs/${org.id}`}
              className={`${PA_PANEL} flex items-center gap-3 p-4 transition-colors hover:border-brand/40`}
            >
              <span aria-hidden="true" className="flex shrink-0 -space-x-2">
                <span
                  className="h-9 w-9 rounded-full border-2 border-card bg-muted"
                  style={org.primary_color ? { backgroundColor: org.primary_color } : undefined}
                />
                {org.secondary_color && (
                  <span
                    className="h-9 w-9 rounded-full border-2 border-card ring-1 ring-border"
                    style={{ backgroundColor: org.secondary_color }}
                  />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {org.name}
                </span>
                <span className="block text-xs text-muted-foreground first-letter:uppercase">
                  {org.abbreviation && `${org.abbreviation} · `}
                  {getLabel(ORG_TYPE_LABELS, org.org_type)}
                  {org.founded_year && ` · Founded ${org.founded_year}`}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
