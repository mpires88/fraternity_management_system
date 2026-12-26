import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { NationalOrgTabs } from '@/components/platform-admin/national-org-tabs'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { getParentOrg, listNationalOrgTemplatesDal } from '@/dal/platform-admin'
import { getPlatformSettingsDal } from '@/dal/platform-settings'
import { listGroupKindsDal, listPlansDal, listRelationshipChoicesDal } from '@/dal/subscriptions'
import { getLabel, ORG_TYPE_LABELS } from '@/lib/constants/labels'
import { createClient } from '@/lib/supabase/server'
import { flattenSettingsJson } from '@/lib/utils/settings'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export default async function EditNationalOrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const [org, templates, platformRow, kinds, relationships, plans] = await Promise.all([
    getParentOrg(supabase, id),
    listNationalOrgTemplatesDal(supabase, id),
    getPlatformSettingsDal(supabase),
    listGroupKindsDal(supabase, id),
    listRelationshipChoicesDal(supabase),
    listPlansDal(supabase),
  ])
  if (!org) notFound()

  // Platform-tier defaults, flattened to dot keys — the settings tab shows
  // them as the inherit fallbacks
  const platformValues = flattenSettingsJson({
    terminology: platformRow.default_terminology,
    governance: platformRow.default_governance,
  })

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-3">
        <Link
          href="/platform-admin/national-orgs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          All nationals
        </Link>
        <PageHeader
          title={org.name}
          description={`${capitalize(getLabel(ORG_TYPE_LABELS, org.org_type))}${org.founded_year ? ` · Founded ${org.founded_year}` : ''}`}
        />
      </div>

      <NationalOrgTabs
        org={org}
        templates={templates}
        platformValues={platformValues}
        platformFeatures={platformRow.default_features}
        kinds={kinds}
        relationships={relationships}
        addOnPlans={plans.filter((p) => p.applies_to === 'secondary' && p.is_active)}
      />
    </div>
  )
}
