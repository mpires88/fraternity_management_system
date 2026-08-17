import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { NationalOrgTabs } from '@/components/platform-admin/national-org-tabs'
import { Button } from '@/components/ui/button'
import { getParentOrg, listNationalOrgTemplatesDal } from '@/dal/platform-admin'
import { getPlatformSettingsDal } from '@/dal/platform-settings'
import { createClient } from '@/lib/supabase/server'
import { flattenSettingsJson } from '@/lib/utils/settings'

export default async function EditNationalOrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const [org, templates, platformRow] = await Promise.all([
    getParentOrg(supabase, id),
    listNationalOrgTemplatesDal(supabase, id),
    getPlatformSettingsDal(supabase),
  ])
  if (!org) notFound()

  // Platform-tier defaults, flattened to dot keys — the settings tab shows
  // them as the inherit fallbacks
  const platformValues = flattenSettingsJson({
    terminology: platformRow.default_terminology,
    governance: platformRow.default_governance,
  })

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/platform-admin/national-orgs">
          <Button variant="ghost" size="icon-xs">
            <ArrowLeft size={14} />
          </Button>
        </Link>
        <div>
          <h2 className="text-xl font-semibold text-foreground">{org.name}</h2>
          <p className="text-sm text-muted-foreground">
            {org.org_type ?? 'organization'}
            {org.founded_year && ` · Founded ${org.founded_year}`}
          </p>
        </div>
      </div>

      <NationalOrgTabs
        org={org}
        templates={templates}
        platformValues={platformValues}
        platformFeatures={platformRow.default_features}
      />
    </div>
  )
}
