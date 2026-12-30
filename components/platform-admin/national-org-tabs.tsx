'use client'

import { Boxes, Palette, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { GroupKindsManager } from '@/components/platform-admin/group-kinds-manager'
import { NationalSettingsForm } from '@/components/platform-admin/national-settings-form'
import { OrgBrandingForm } from '@/components/platform-admin/org-branding-form'
import type { NationalOrgTemplateRow, ParentOrgRow } from '@/dal/platform-admin'
import type { GroupKind, SubscriptionPlan } from '@/lib/utils/subscription'

const TABS = [
  { id: 'branding', label: 'Branding', icon: <Palette size={14} /> },
  { id: 'settings', label: 'Settings', icon: <SlidersHorizontal size={14} /> },
  { id: 'kinds', label: 'Group kinds', icon: <Boxes size={14} /> },
] as const

type TabId = (typeof TABS)[number]['id']

export function NationalOrgTabs({
  org,
  templates,
  platformValues,
  platformFeatures,
  kinds,
  relationships,
  addOnPlans,
}: {
  org: ParentOrgRow
  templates: NationalOrgTemplateRow[]
  platformValues: Record<string, unknown>
  platformFeatures: Record<string, boolean>
  kinds: GroupKind[]
  relationships: { id: string; name: string; sees: Record<string, boolean> }[]
  addOnPlans: SubscriptionPlan[]
}) {
  const [activeTab, setActiveTab] = useState<TabId>('branding')

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        className="inline-flex gap-1 rounded-full border border-border bg-muted/50 p-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'branding' ? (
        <OrgBrandingForm org={org} />
      ) : activeTab === 'kinds' ? (
        <GroupKindsManager
          parentOrganizationId={org.id}
          nationalName={org.name}
          kinds={kinds}
          relationships={relationships}
          plans={addOnPlans}
        />
      ) : (
        <NationalSettingsForm
          org={org}
          templates={templates}
          platformValues={platformValues}
          platformFeatures={platformFeatures}
        />
      )}
    </div>
  )
}
