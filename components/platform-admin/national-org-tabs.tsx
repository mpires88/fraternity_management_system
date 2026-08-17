'use client'

import { Palette, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { NationalSettingsForm } from '@/components/platform-admin/national-settings-form'
import { OrgBrandingForm } from '@/components/platform-admin/org-branding-form'
import type { NationalOrgTemplateRow, ParentOrgRow } from '@/dal/platform-admin'

const TABS = [
  { id: 'branding', label: 'Branding', icon: <Palette size={14} /> },
  { id: 'settings', label: 'Settings', icon: <SlidersHorizontal size={14} /> },
] as const

type TabId = (typeof TABS)[number]['id']

export function NationalOrgTabs({
  org,
  templates,
  platformValues,
  platformFeatures,
}: {
  org: ParentOrgRow
  templates: NationalOrgTemplateRow[]
  platformValues: Record<string, unknown>
  platformFeatures: Record<string, boolean>
}) {
  const [activeTab, setActiveTab] = useState<TabId>('branding')

  return (
    <div className="space-y-6">
      <div className="flex gap-1 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3 py-2 text-sm border-b-2 -mb-px transition-colors ${
              activeTab === tab.id
                ? 'border-brand text-brand font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'branding' ? (
        <OrgBrandingForm org={org} />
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
