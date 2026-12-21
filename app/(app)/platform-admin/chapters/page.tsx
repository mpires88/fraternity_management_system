import { EmptyCard, PA_PANEL, PA_PILL, PageHeader } from '@/components/platform-admin/pa-ui'
import { listOrganizations } from '@/dal/platform-admin'
import { getLabel, ORG_TYPE_LABELS } from '@/lib/constants/labels'
import { createClient } from '@/lib/supabase/server'

const TH = 'px-5 py-3 text-left text-xs font-semibold text-muted-foreground'

export default async function ChaptersPage() {
  const supabase = await createClient()
  const orgs = await listOrganizations(supabase)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chapters"
        description={`${orgs.length} ${orgs.length === 1 ? 'chapter' : 'chapters'} across every national.`}
      />

      {orgs.length === 0 ? (
        <EmptyCard title="No chapters yet">
          Set up the first one from “Set up a chapter” in the side panel.
        </EmptyCard>
      ) : (
        <div className={`${PA_PANEL} overflow-hidden`}>
          <table className="w-full text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className={TH}>
                  Chapter
                </th>
                <th scope="col" className={TH}>
                  National
                </th>
                <th scope="col" className={`${TH} hidden sm:table-cell`}>
                  Kind
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orgs.map((org) => (
                <tr key={org.id}>
                  <td className="px-5 py-3.5 font-semibold text-foreground">{org.name}</td>
                  <td className="px-5 py-3.5 text-muted-foreground">
                    {org.parent_organizations?.name ?? '—'}
                  </td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">
                    <span className={`${PA_PILL} bg-muted text-muted-foreground`}>
                      {getLabel(ORG_TYPE_LABELS, org.org_type)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
