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
import { ChangeRequestsTab } from './tabs/change-requests-tab'
import { FeatureFlagsTab } from './tabs/feature-flags-tab'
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
  { id: 'org', label: 'Org Details', icon: <Settings size={15} />, superOnly: false },
  { id: 'features', label: 'Features', icon: <ToggleLeft size={15} />, superOnly: true },
  {
    id: 'terminology',
    label: 'Terminology',
    icon: <SlidersHorizontal size={15} />,
    superOnly: false,
  },
  { id: 'roles', label: 'Roles', icon: <Users size={15} />, superOnly: false },
  { id: 'statuses', label: 'Statuses', icon: <Shield size={15} />, superOnly: false },
  { id: 'positions', label: 'Positions', icon: <Briefcase size={15} />, superOnly: false },
  { id: 'terms', label: 'Terms', icon: <Calendar size={15} />, superOnly: false },
  { id: 'rollover', label: 'Rollover', icon: <RefreshCw size={15} />, superOnly: false },
  {
    id: 'change-requests',
    label: 'Change Requests',
    icon: <ClipboardList size={15} />,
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
    <div className="flex gap-6">
      <nav className="w-48 shrink-0 space-y-0.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm transition-colors ${
              activeTab === tab.id
                ? 'bg-brand/10 text-brand font-medium'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.id === 'change-requests' && changeRequests.length > 0 && (
              <span className="ml-auto bg-destructive text-destructive-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {changeRequests.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="flex-1 min-w-0">
        {activeTab === 'org' && (
          <div className="space-y-6">
            <OrgDetailsTab settings={settings} />
            <TimeZoneCard />
            <HandoverCard />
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
          <div className="space-y-6">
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
