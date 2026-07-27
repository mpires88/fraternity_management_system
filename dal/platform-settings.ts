import { cache } from 'react'
import type { DbClient } from '@/dal/types'
import {
  type EffectiveSettings,
  extractLockedJson,
  flattenSettingsJson,
  resolveSettings,
  SETTINGS_REGISTRY,
  type TierValues,
} from '@/lib/utils/settings'

export type PlatformSettingsRow = {
  product_name: string
  logo_url: string | null
  support_email: string | null
  primary_domain: string | null
  default_features: Record<string, boolean>
  default_terminology: Record<string, unknown>
  default_governance: Record<string, unknown>
  plan_defaults: Record<string, unknown> | null
  updated_at: string
}

const FALLBACK: PlatformSettingsRow = {
  product_name: 'Chapter Management Platform',
  logo_url: null,
  support_email: null,
  primary_domain: null,
  default_features: {},
  default_terminology: {},
  default_governance: {},
  plan_defaults: null,
  updated_at: new Date(0).toISOString(),
}

/**
 * The singleton platform row. React cache(): at most one read per request
 * even though every page's group context resolves settings. Falls back to
 * safe defaults rather than failing the page if the row is missing.
 */
export const getPlatformSettingsDal = cache(
  async (supabase: DbClient): Promise<PlatformSettingsRow> => {
    const { data } = await supabase.from('platform_settings').select('*').maybeSingle()
    if (!data) return FALLBACK
    return {
      product_name: data.product_name,
      logo_url: data.logo_url,
      support_email: data.support_email,
      primary_domain: data.primary_domain,
      default_features: (data.default_features as Record<string, boolean>) ?? {},
      default_terminology: (data.default_terminology as Record<string, unknown>) ?? {},
      default_governance: (data.default_governance as Record<string, unknown>) ?? {},
      plan_defaults: (data.plan_defaults as Record<string, unknown> | null) ?? null,
      updated_at: data.updated_at,
    }
  }
)

function platformTier(row: PlatformSettingsRow): TierValues {
  return {
    values: flattenSettingsJson({
      terminology: row.default_terminology,
      governance: row.default_governance,
    }),
  }
}

function nationalTier(settings: Record<string, unknown> | null): TierValues | null {
  if (!settings) return null
  return {
    values: flattenSettingsJson(settings),
    locked: extractLockedJson(settings),
  }
}

function groupTier(
  settings: Record<string, unknown> | null,
  terminology: Record<string, unknown> | null
): TierValues {
  const values = flattenSettingsJson(settings)
  // groups.terminology is its own column (predates the hierarchy) — surface
  // its entries as terminology.* overrides
  for (const [k, v] of Object.entries(terminology ?? {})) {
    if (v !== undefined && v !== null) values[`terminology.${k}`] = v
  }
  return { values }
}

/**
 * Effective settings from already-loaded group data — the group-context path,
 * which has the group row in hand and must not re-read it.
 */
export async function buildEffectiveSettingsDal(
  supabase: DbClient,
  input: {
    groupSettings: Record<string, unknown> | null
    groupTerminology: Record<string, unknown> | null
    parentOrgId: string | null
  }
): Promise<EffectiveSettings> {
  const [platformRow, parentSettings] = await Promise.all([
    getPlatformSettingsDal(supabase),
    input.parentOrgId
      ? supabase
          .from('parent_organizations')
          .select('settings')
          .eq('id', input.parentOrgId)
          .maybeSingle()
          .then((r) => (r.data?.settings as Record<string, unknown> | null) ?? null)
      : Promise.resolve(null),
  ])

  return resolveSettings(
    SETTINGS_REGISTRY.map((d) => d.key),
    {
      platform: platformTier(platformRow),
      national: nationalTier(parentSettings),
      group: groupTier(input.groupSettings, input.groupTerminology),
    }
  )
}

/**
 * Standalone resolution by group id — for write-surface enforcement (a group
 * settings action re-resolves to reject overrides of locked keys) and any
 * caller without a loaded context.
 */
export async function resolveGroupSettingsDal(
  supabase: DbClient,
  groupId: string
): Promise<EffectiveSettings> {
  const { data: group, error } = await supabase
    .from('groups')
    .select('settings, terminology, organization_id')
    .eq('id', groupId)
    .single()
  if (error) throw new Error(`Failed to load group settings: ${error.message}`)

  const { data: org } = await supabase
    .from('organizations')
    .select('parent_organization_id')
    .eq('id', group.organization_id)
    .single()

  return buildEffectiveSettingsDal(supabase, {
    groupSettings: (group.settings as Record<string, unknown> | null) ?? null,
    groupTerminology: (group.terminology as Record<string, unknown> | null) ?? null,
    parentOrgId: org?.parent_organization_id ?? null,
  })
}
