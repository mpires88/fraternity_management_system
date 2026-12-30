'use client'

import {
  Briefcase,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  NotebookPen,
  RefreshCw,
  Settings,
  Shield,
  SlidersHorizontal,
  ToggleLeft,
  Users,
  Vote,
} from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import type { AdminSettingsData } from '@/dal/admin'
import type { ChangeRequest } from '@/dal/change-requests'
import type { PositionRow } from '@/dal/positions'
import type { EventCategory } from '@/lib/utils/events'
import type { CategoryMinutes, MeetingTemplate } from '@/lib/utils/meetings'
import type { EffectiveSettings } from '@/lib/utils/settings'
import type {
  GroupSubscription,
  PeopleApproval,
  SubscriptionPayment,
} from '@/lib/utils/subscription'
import { CandidatesCard } from './tabs/candidates-card'
import { BoardVoteCard, ChangeApprovalCard } from './tabs/change-approval-cards'
import { ChangeRequestsTab } from './tabs/change-requests-tab'
import { EventCategoriesCard } from './tabs/event-categories-card'
import { FeatureFlagsTab } from './tabs/feature-flags-tab'
import { FixWindowCard } from './tabs/fix-window-card'
import { HandoverCard } from './tabs/handover-card'
import {
  AgendaRequestsCard,
  LateArrivalCard,
  MeetingTemplatesCard,
  MinutesCard,
  PublishDeadlineCard,
} from './tabs/minutes-settings-cards'
import { OrgDetailsTab } from './tabs/org-details-tab'
import { PositionsTab } from './tabs/positions-tab'
import { ReviewCommitteeCard } from './tabs/review-committee-card'
import { RoleTypesTab } from './tabs/role-types-tab'
import { RolloverTab } from './tabs/rollover-tab'
import { RushPeriodCard } from './tabs/rush-period-card'
import { StatusDefinitionsTab } from './tabs/status-definitions-tab'
import { SubscriptionTab } from './tabs/subscription-tab'
import { TermDefinitionsTab } from './tabs/term-definitions-tab'
import { TerminologyTab } from './tabs/terminology-tab'
import { TimeZoneCard } from './tabs/time-zone-card'

// Grouped so an admin finds a setting by what it is about. A new setting
// goes in the section it belongs to, not on General.
const ALL_TABS = [
  { id: 'org', group: 'Chapter', label: 'General', icon: <Settings size={16} />, superOnly: false },
  {
    id: 'terminology',
    group: 'Chapter',
    label: 'Wording',
    icon: <SlidersHorizontal size={16} />,
    superOnly: false,
  },
  {
    id: 'features',
    group: 'Chapter',
    label: 'Features',
    icon: <ToggleLeft size={16} />,
    superOnly: true,
  },
  {
    id: 'subscription',
    group: 'Chapter',
    label: 'Subscription',
    icon: <CreditCard size={16} />,
    superOnly: false,
  },
  { id: 'roles', group: 'People', label: 'Roles', icon: <Users size={16} />, superOnly: false },
  {
    id: 'statuses',
    group: 'People',
    label: 'Statuses',
    icon: <Shield size={16} />,
    superOnly: false,
  },
  {
    id: 'positions',
    group: 'People',
    label: 'Positions',
    icon: <Briefcase size={16} />,
    superOnly: false,
  },
  {
    id: 'change-requests',
    group: 'People',
    label: 'Profile changes',
    icon: <ClipboardList size={16} />,
    superOnly: false,
  },
  {
    id: 'terms',
    group: 'Calendar',
    label: 'Terms',
    icon: <Calendar size={16} />,
    superOnly: false,
  },
  {
    id: 'rollover',
    group: 'Calendar',
    label: 'New term rollover',
    icon: <RefreshCw size={16} />,
    superOnly: false,
  },
  {
    id: 'events',
    group: 'Calendar',
    label: 'Events',
    icon: <CalendarCheck size={16} />,
    superOnly: false,
  },
  {
    id: 'minutes',
    group: 'Calendar',
    label: 'Minutes',
    icon: <NotebookPen size={16} />,
    superOnly: false,
  },
  {
    id: 'requirements',
    group: 'Rules',
    label: 'Requirements',
    icon: <ClipboardCheck size={16} />,
    superOnly: false,
  },
  { id: 'voting', group: 'Rules', label: 'Voting', icon: <Vote size={16} />, superOnly: false },
] as const

type TabId = (typeof ALL_TABS)[number]['id']

export function AdminPanel({
  settings,
  isSuperUser,
  changeRequests,
  positions,
  members,
  eventCategories,
  subgroups,
  categoryMinutes,
  meetingTemplates,
  groupName,
  effectiveSettings,
  nationalName,
  overseerName,
  initialTab,
  subscription,
  payments,
  peopleApprovals,
}: {
  settings: AdminSettingsData
  isSuperUser: boolean
  changeRequests: ChangeRequest[]
  positions: PositionRow[]
  eventCategories: EventCategory[]
  subgroups: { id: string; name: string }[]
  categoryMinutes: CategoryMinutes[]
  meetingTemplates: MeetingTemplate[]
  groupName: string
  members: Array<{ id: string; name: string }>
  effectiveSettings: EffectiveSettings
  nationalName: string | null
  overseerName: string | null
  /** this group's own subscription; null when it could not be loaded */
  subscription: GroupSubscription | null
  payments: SubscriptionPayment[]
  peopleApprovals: PeopleApproval[]
  /** The section to open first (`?tab=positions`); General when absent or unknown. */
  initialTab?: string
}) {
  const tabs = useMemo(() => ALL_TABS.filter((t) => !t.superOnly || isSuperUser), [isSuperUser])
  const [activeTab, setActiveTab] = useState<TabId>(
    tabs.find((t) => t.id === initialTab)?.id ?? tabs[0].id
  )

  return (
    <>
      {/* Chapter setup is done on a computer. A phone gets the one day-to-day
          job on this page: profile changes waiting for an answer. */}
      <div className="space-y-5 md:hidden">
        <p className="rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          Setting up the chapter (roles, positions, terms and rules) is done on a computer. Here you
          can answer profile changes that are waiting.
        </p>
        <ChangeRequestsTab requests={changeRequests} />
      </div>

      <div className="flex gap-8 max-md:hidden">
        <nav
          aria-label="Settings sections"
          className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col md:overflow-visible"
        >
          {tabs.map((tab, i) => (
            <Fragment key={tab.id}>
              {tab.group !== tabs[i - 1]?.group && (
                <p
                  className={`px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground max-md:hidden ${i > 0 ? 'pt-4' : ''}`}
                >
                  {tab.group}
                </p>
              )}
              <button
                type="button"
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
            </Fragment>
          ))}
        </nav>

        <div className="min-w-0 flex-1 md:max-w-3xl">
          {activeTab === 'org' && (
            <div className="space-y-5">
              <OrgDetailsTab settings={settings} canEditNames={isSuperUser} />
              <TimeZoneCard />
            </div>
          )}
          {activeTab === 'features' && isSuperUser && <FeatureFlagsTab settings={settings} />}
          {activeTab === 'subscription' && (
            <SubscriptionTab
              subscription={subscription}
              payments={payments}
              approvals={peopleApprovals}
              groupName={groupName}
            />
          )}
          {activeTab === 'terminology' && (
            <TerminologyTab
              section="terminology"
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
          {activeTab === 'rollover' && (
            <div className="space-y-5">
              <RolloverTab positions={positions} members={members} />
              <HandoverCard />
            </div>
          )}
          {activeTab === 'events' && (
            <EventCategoriesCard categories={eventCategories} positions={positions} />
          )}
          {activeTab === 'minutes' && (
            <div className="space-y-5">
              <MinutesCard
                categories={categoryMinutes}
                templates={meetingTemplates}
                positions={positions}
                statuses={settings.statusDefinitions}
                subgroups={subgroups}
                groupName={groupName}
              />
              <PublishDeadlineCard />
              <AgendaRequestsCard />
              <LateArrivalCard />
              <MeetingTemplatesCard templates={meetingTemplates} />
            </div>
          )}
          {activeTab === 'requirements' && (
            <div className="space-y-5">
              <CandidatesCard />
              <FixWindowCard />
              <ChangeApprovalCard />
              <ReviewCommitteeCard subgroups={subgroups} />
            </div>
          )}
          {activeTab === 'voting' && (
            <div className="space-y-5">
              <TerminologyTab
                section="governance"
                effectiveSettings={effectiveSettings}
                nationalName={nationalName}
                overseerName={overseerName}
              />
              <BoardVoteCard />
            </div>
          )}
          {activeTab === 'change-requests' && <ChangeRequestsTab requests={changeRequests} />}
        </div>
      </div>
    </>
  )
}
