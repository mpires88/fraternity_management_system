import { FEATURE_CATALOG } from '@/lib/constants/features'

/** Features a plan can include or leave out. Anything else is always on. */
const PLAN_KEYS: readonly string[] = FEATURE_CATALOG.map((f) => f.key)

/** First segment of a page's path under the group, and the feature it belongs to. */
const FEATURE_OF_PAGE: Record<string, string> = {
  events: 'events',
  recruitment: 'recruitment',
  members: 'members',
  officers: 'members',
  subgroups: 'subgroups',
  housing: 'house',
  budget: 'budget',
  reimbursements: 'budget',
  issues: 'issues',
}

/**
 * What a group has switched on, less what its plan leaves out.
 * `plan` null means the group is not held to a plan.
 */
export function applyPlanFeatures(
  features: Record<string, boolean> | null | undefined,
  plan: string[] | null | undefined
): Record<string, boolean> {
  const out = { ...(features ?? {}) }
  if (!plan) return out
  for (const key of PLAN_KEYS) {
    if (!plan.includes(key)) out[key] = false
  }
  return out
}

/** True when the plan leaves this feature out. */
export function leftOutByPlan(key: string, plan: string[] | null | undefined): boolean {
  return !!plan && PLAN_KEYS.includes(key) && !plan.includes(key)
}

/**
 * The feature a page belongs to when the group's plan leaves it out, else
 * null. `path` is the part after /[code]/[group]/, such as "housing/chores".
 */
export function pageLeftOutByPlan(path: string, plan: string[] | null | undefined): string | null {
  const key = FEATURE_OF_PAGE[path.split('/').filter(Boolean)[0] ?? '']
  if (!key || !leftOutByPlan(key, plan)) return null
  return FEATURE_CATALOG.find((f) => f.key === key)?.label ?? key
}
