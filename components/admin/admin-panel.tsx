'use client'

import {
  Briefcase,
  Calendar,
  ClipboardList,
  RefreshCw,
  Settings,
  Shield,
  SlidersHorizontal,
  ToggleLeft,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AdminSettingsData } from '@/dal/admin'
import type { ChangeRequest } from '@/dal/change-requests'
import type { PositionRow } from '@/dal/positions'
import type { EffectiveSettings } from '@/lib/utils/settings'
import { CandidatesCard } from './tabs/candidates-card'
import { ChangeRequestsTab } from './tabs/change-requests-tab'
import { FeatureFlagsTab } from './tabs/feature-flags-tab'
import { FixWindowCard } from './tabs/fix-window-card'
import { HandoverCard } from './tabs/handover-card'
import { OrgDetailsTab } from './tabs/org-details-tab'
import { PositionsTab } from './tabs/positions-tab'
import { RoleTypesTab } from './tabs/role-types-tab'
import { RolloverTab } from './tabs/rollover-tab'
import { RushPeriodCard } from './tabs/rush-period-card'
import { StatusDefinitionsTab } from './tabs/status-definitions-tab'
import { TermDefinitionsTab } from './tabs/term-definitions-tab'
import { TerminologyTab } from './tabs/terminology-tab'
import { TimeZoneCard } from './tabs/time-zone-card'

const ALL_TABS = [
  { id: 'org', label: 'General', icon: <Settings size={16} />, superOnly: false },
  { id: 'features', label: 'Features', icon: <ToggleLeft size={16} />, superOnly: true },
  { id: 'terminology', label: 'Wording', icon: <SlidersHorizontal size={16} />, superOnly: false },
  { id: 'roles', label: 'Roles', icon: <Users size={16} />, superOnly: false },
  { id: 'statuses', label: 'Statuses', icon: <Shield size={16} />, superOnly: false },
  { id: 'positions', label: 'Positions', icon: <Briefcase size={16} />, superOnly: false },
  { id: 'terms', label: 'Terms', icon: <Calendar size={16} />, superOnly: false },
  { id: 'rollover', label: 'New term rollover', icon: <RefreshCw size={16} />, superOnly: false },
  {
    id: 'change-requests',
    label: 'Profile changes',
    icon: <ClipboardList size={16} />,
    superOnly: false,
  },
] as const

type TabId = (typeof ALL_TABS)[number]['id']

export function AdminPanel({
  settings,
  isSuperUser,
  changeRequests,
  positions,
  members,
  effectiveSettings,
  nationalName,
  overseerName,
}: {
  settings: AdminSettingsData
  isSuperUser: boolean
  changeRequests: ChangeRequest[]
  positions: PositionRow[]
  members: Array<{ id: string; name: string }>
  effectiveSettings: EffectiveSettings
  nationalName: string | null
  overseerName: string | null
}) {
  const tabs = useMemo(() => ALL_TABS.filter((t) => !t.superOnly || isSuperUser), [isSuperUser])
  const [activeTab, setActiveTab] = useState<TabId>(tabs[0].id)

  return (
    <div className="flex flex-col gap-5 md:flex-row md:gap-8">
      <nav
        aria-label="Settings sections"
        className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col md:overflow-visible"
      >
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm transition-colors md:w-full ${
              activeTab === tab.id
                ? 'bg-brand/10 font-semibold text-brand'
                : 'font-medium text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.id === 'change-requests' && changeRequests.length > 0 && (
              <span className="ml-auto rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-bold leading-none text-destructive-foreground">
                {changeRequests.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="flex-1 min-w-0">
        {activeTab === 'org' && (
          <div className="space-y-5">
            <OrgDetailsTab settings={settings} canEditNames={isSuperUser} />
            <TimeZoneCard />
            <HandoverCard />
            <CandidatesCard />
            <FixWindowCard />
          </div>
        )}
        {activeTab === 'features' && isSuperUser && <FeatureFlagsTab settings={settings} />}
        {activeTab === 'terminology' && (
          <TerminologyTab
            effectiveSettings={effectiveSettings}
            nationalName={nationalName}
            overseerName={overseerName}
          />
        )}
        {activeTab === 'roles' && <RoleTypesTab settings={settings} />}
        {activeTab === 'statuses' && <StatusDefinitionsTab settings={settings} />}
        {activeTab === 'positions' && <PositionsTab settings={settings} />}
        {activeTab === 'terms' && (
          <div className="space-y-5">
            <TermDefinitionsTab settings={settings} />
            <RushPeriodCard />
          </div>
        )}
        {activeTab === 'rollover' && <RolloverTab positions={positions} members={members} />}
        {activeTab === 'change-requests' && <ChangeRequestsTab requests={changeRequests} />}
      </div>
    </div>
  )
}
