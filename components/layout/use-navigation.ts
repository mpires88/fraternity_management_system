'use client'

import { useOrg } from '@/lib/context/org-context'
import { buildNavigation, isRushPeriod, type Navigation } from '@/lib/utils/navigation'

/** The current person's navigation for the current group, plus its base path. */
export function useNavigation(): { nav: Navigation; base: string } {
  const { parentOrg, org, group, permissions, isPlatformAdmin, canSeeOversight } = useOrg()
  const base = parentOrg
    ? `/${parentOrg.slug}/${org.slug}/${group.slug}`
    : `/${org.slug}/${org.slug}/${group.slug}`
  const nav = buildNavigation({
    features: group.features as Record<string, boolean | undefined>,
    isAdmin: permissions.access_level === 'full',
    isPlatformAdmin,
    recruitmentLabel: (group.terminology as Record<string, string> | null)?.recruitment,
    rushActive: isRushPeriod(group.settings),
    canSeeOversight,
  })
  return { nav, base }
}
