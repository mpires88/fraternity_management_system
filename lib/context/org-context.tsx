'use client'

import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react'
import type { Group } from '@/dal/group-context'
import type {
  EffectivePermissions,
  ModuleRoles,
  Org,
  OrgMembership,
  Person,
  RoleType,
  StatusDefinition,
} from '@/lib/types/db'
import { deviceTimeZone, isValidTimeZone } from '@/lib/utils/dates'
import { canManageModule, getEffectivePermissions, mergePermissions } from '@/lib/utils/permissions'
import { chapterTimeZone, type EffectiveSettings } from '@/lib/utils/settings'

export type ParentOrgInfo = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  primary_color: string | null
  secondary_color: string | null
}

export type ActiveRole = {
  membership: OrgMembership
  roleType: RoleType
  statusDefinition: StatusDefinition
}

export type OrgContextValue = {
  parentOrg: ParentOrgInfo | null
  org: Org
  group: Group
  person: Person
  roles: ActiveRole[]
  roleType: RoleType
  statusDefinition: StatusDefinition
  membership: OrgMembership
  /** @deprecated Use roleType */
  membershipType: RoleType
  permissions: EffectivePermissions
  allGroups: Array<{ group: Group; parentSlug: string | null; orgSlug: string }>
  moduleRoles: ModuleRoles
  /** Offer the Oversight page (18.4) */
  canSeeOversight: boolean
  canManage: (module: keyof ModuleRoles) => boolean
  switchGroup: (groupSlug: string, orgSlug?: string, parentSlug?: string) => void
  isPlatformAdmin: boolean
  /** Three-tier resolved settings (16.2): group ?? national ?? platform,
   * with higher-tier locks winning. */
  effectiveSettings: EffectiveSettings
  /** The chapter's IANA time zone — officers enter times in it (Phase 19). */
  chapterTimeZone: string
}

const OrgContext = createContext<OrgContextValue | null>(null)

export function OrgProvider({
  value,
  children,
}: {
  value: Omit<
    OrgContextValue,
    | 'permissions'
    | 'canManage'
    | 'switchGroup'
    | 'membershipType'
    | 'roleType'
    | 'statusDefinition'
    | 'membership'
    | 'chapterTimeZone'
  >
  children: React.ReactNode
}) {
  const router = useRouter()

  const permSets = value.roles.map((r) => getEffectivePermissions(r.roleType, r.statusDefinition))
  const permissions = mergePermissions(permSets)

  const primary = value.roles[0]

  const canManage = useCallback(
    (module: keyof ModuleRoles) =>
      canManageModule(module, permissions.access_level, value.moduleRoles),
    [permissions.access_level, value.moduleRoles]
  )

  const switchGroup = useCallback(
    (groupSlug: string, orgSlug?: string, parentSlug?: string) => {
      const oSlug = orgSlug ?? value.org.slug
      const pSlug = parentSlug ?? value.parentOrg?.slug
      const path = pSlug
        ? `/${pSlug}/${oSlug}/${groupSlug}/dashboard`
        : `/${oSlug}/${oSlug}/${groupSlug}/dashboard`
      router.push(path)
    },
    [router, value.org.slug, value.parentOrg?.slug]
  )

  return (
    <OrgContext.Provider
      value={{
        ...value,
        membership: primary.membership,
        roleType: primary.roleType,
        statusDefinition: primary.statusDefinition,
        membershipType: primary.roleType,
        permissions,
        canManage,
        switchGroup,
        chapterTimeZone: chapterTimeZone(value.effectiveSettings),
      }}
    >
      {children}
    </OrgContext.Provider>
  )
}

export function useOrg(): OrgContextValue {
  const ctx = useContext(OrgContext)
  if (!ctx) throw new Error('useOrg must be used within OrgProvider')
  return ctx
}

const subscribeNever = () => () => {}

/**
 * The zone the viewer reads times in (Phase 19): their My settings choice
 * (`persons.time_zone`), else the device's zone. With no setting, the server
 * render and hydration use the chapter zone, then the client switches — so
 * there is no hydration mismatch.
 */
export function useViewerTimeZone(): string {
  const { chapterTimeZone: chapterZone, person } = useOrg()
  const device = useSyncExternalStore(subscribeNever, deviceTimeZone, () => chapterZone)
  return person.time_zone && isValidTimeZone(person.time_zone) ? person.time_zone : device
}
