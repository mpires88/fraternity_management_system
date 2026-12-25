import { cache } from 'react'
import type { DbClient, MutationResult } from '@/dal/types'
import { PRODUCT_NAME } from '@/lib/constants/product'
import { logger } from '@/lib/logging'
import type { Json } from '@/lib/supabase/types'
import {
  type EffectiveSettings,
  flattenSettingsJson,
  nationalTierFromJson,
  overseerTierFromJson,
  resolveSettings,
  SETTINGS_REGISTRY,
  type TierValues,
} from '@/lib/utils/settings'
import {
  canSendEmail,
  type EmailOptionKey,
  type EmailOptions,
  type EmailTemplates,
  emailServiceFrom,
  parseEmailOptions,
  parseEmailTemplates,
} from '@/lib/utils/site-email'

export type PlatformSettingsRow = {
  product_name: string
  logo_url: string | null
  support_email: string | null
  primary_domain: string | null
  default_features: Record<string, boolean>
  default_terminology: Record<string, unknown>
  default_governance: Record<string, unknown>
  plan_defaults: Record<string, unknown> | null
  /** which emails the site may send (Phase 25.2); all off until turned on */
  email_options: EmailOptions
  /** edited wording per kind of email; a kind that is absent uses the original */
  email_templates: EmailTemplates
  updated_at: string
}

// `email_options` is not in the generated types until `npm run types:db` is re-run.
const emailOptionsOf = (row: unknown): EmailOptions =>
  parseEmailOptions((row as { email_options?: unknown } | null)?.email_options)
const emailTemplatesOf = (row: unknown): EmailTemplates =>
  parseEmailTemplates((row as { email_templates?: unknown } | null)?.email_templates)

const FALLBACK: PlatformSettingsRow = {
  product_name: PRODUCT_NAME,
  logo_url: null,
  support_email: null,
  primary_domain: null,
  default_features: {},
  default_terminology: {},
  default_governance: {},
  plan_defaults: null,
  email_options: parseEmailOptions(null),
  email_templates: {},
  updated_at: new Date(0).toISOString(),
}

/**
 * The singleton platform row. React cache(): at most one read per request
 * even though every page's group context resolves settings. Falls back to
 * safe defaults rather than failing the page if the row is missing.
 */
export const getPlatformSettingsDal = cache(
  async (supabase: DbClient): Promise<PlatformSettingsRow> => {
    const { data, error } = await supabase.from('platform_settings').select('*').maybeSingle()
    if (error) {
      // A failed read is NOT "row missing" — surface it before falling back,
      // or a transient error silently blanks every platform default
      logger.error(new Error(`platform_settings read failed: ${error.message}`), {
        scope: 'getPlatformSettingsDal',
        code: error.code,
      })
      return FALLBACK
    }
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
      email_options: emailOptionsOf(data),
      email_templates: emailTemplatesOf(data),
      updated_at: data.updated_at,
    }
  }
)

/**
 * Strict read for the 16.7 edit surface — unlike the cached read-path
 * loader, this throws instead of serving FALLBACK: prefilling an edit form
 * with fallback values after a failed read would let a save silently wipe
 * the real row.
 */
export async function getPlatformSettingsForEditDal(
  supabase: DbClient
): Promise<PlatformSettingsRow> {
  const { data, error } = await supabase.from('platform_settings').select('*').single()
  if (error) throw new Error(`Failed to load platform settings: ${error.message}`)
  return {
    product_name: data.product_name,
    logo_url: data.logo_url,
    support_email: data.support_email,
    primary_domain: data.primary_domain,
    default_features: (data.default_features as Record<string, boolean>) ?? {},
    default_terminology: (data.default_terminology as Record<string, unknown>) ?? {},
    default_governance: (data.default_governance as Record<string, unknown>) ?? {},
    plan_defaults: (data.plan_defaults as Record<string, unknown> | null) ?? null,
    email_options: emailOptionsOf(data),
    email_templates: emailTemplatesOf(data),
    updated_at: data.updated_at,
  }
}

export type UpdatePlatformSettingsInput = {
  product_name: string
  logo_url?: string | null
  support_email?: string | null
  primary_domain?: string | null
  default_features?: Record<string, boolean>
  default_terminology?: Record<string, string>
  default_governance?: Record<string, number | undefined>
}

/**
 * Updates the singleton row (16.7). The jsonb defaults are wholly owned by
 * this surface, so they replace outright — plan_defaults is deliberately
 * NOT writable here (billing is read-only groundwork, §12 guardrail). No
 * updated_at trigger exists; stamped explicitly alongside updated_by.
 */
export async function updatePlatformSettingsDal(
  supabase: DbClient,
  input: UpdatePlatformSettingsInput,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await supabase
    .from('platform_settings')
    .update({
      product_name: input.product_name.trim(),
      logo_url: input.logo_url ?? null,
      support_email: input.support_email ?? null,
      primary_domain: input.primary_domain ?? null,
      default_features: (input.default_features ?? {}) as NonNullable<Json>,
      default_terminology: (input.default_terminology ?? {}) as NonNullable<Json>,
      default_governance: dropUndefined(input.default_governance ?? {}) as NonNullable<Json>,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  // RLS matching 0 rows is silent (recurring finding #1)
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}

const dropUndefined = (r: Record<string, number | undefined>): Record<string, number> =>
  Object.fromEntries(Object.entries(r).filter((e): e is [string, number] => e[1] !== undefined))

function platformTier(row: PlatformSettingsRow): TierValues {
  return {
    values: flattenSettingsJson({
      terminology: row.default_terminology,
      governance: row.default_governance,
    }),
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
 * Effective settings from already-loaded tier data — the group-context path,
 * which has the group AND parent-org rows in hand and must not re-read
 * either. Only the platform singleton is fetched (request-cached).
 */
export async function buildEffectiveSettingsDal(
  supabase: DbClient,
  input: {
    groupSettings: Record<string, unknown> | null
    groupTerminology: Record<string, unknown> | null
    parentSettings: Record<string, unknown> | null
    /** `group_relationships.settings` of the group overseeing this one (18.6) */
    overseerSettings?: Record<string, unknown> | null
  }
): Promise<EffectiveSettings> {
  const platformRow = await getPlatformSettingsDal(supabase)

  return resolveSettings(
    SETTINGS_REGISTRY.map((d) => d.key),
    {
      platform: platformTier(platformRow),
      // nationalTierFromJson also maps the pre-16.5 top-level national
      // bid_vote_threshold into governance.* (rush back-compat)
      national: nationalTierFromJson(input.parentSettings),
      overseer: overseerTierFromJson(input.overseerSettings),
      group: groupTier(input.groupSettings, input.groupTerminology),
    }
  )
}

/** Relationship types whose parent side may set and lock the child's settings. */
export const SETTINGS_OVERSEER_TYPES = ['oversees', 'governs']

export type OverseerTier = {
  /** The relationship's stored settings (overseer tier + its other keys) */
  settings: Record<string, unknown>
  /** The overseeing group's name, when this person may see that group */
  overseerName: string | null
}

/**
 * The settings tier of the group that oversees `groupId` (18.6): the oldest
 * active `oversees` / `governs` relationship with this group as the child.
 * Members of the child group can read the row (`group_relationships_select`).
 * A failed read resolves as "no overseer" — logged, because that silently
 * drops the overseer's locks for the request.
 */
export async function getOverseerTierDal(
  supabase: DbClient,
  groupId: string
): Promise<OverseerTier | null> {
  const { data: types } = await supabase
    .from('org_relationship_types')
    .select('id')
    .in('slug', SETTINGS_OVERSEER_TYPES)
  if (!types?.length) return null

  const { data: rels, error } = await supabase
    .from('group_relationships')
    .select('parent_group_id, settings')
    .eq('child_group_id', groupId)
    .eq('status', 'active')
    .in(
      'relationship_type_id',
      types.map((t) => t.id)
    )
    .order('created_at', { ascending: true })
    .limit(1)
  if (error) {
    logger.error(new Error(`overseer settings read failed: ${error.message}`), {
      scope: 'getOverseerTierDal',
      code: error.code,
    })
    return null
  }
  const rel = rels?.[0]
  if (!rel) return null

  const { data: parent } = await supabase
    .from('groups')
    .select('name')
    .eq('id', rel.parent_group_id)
    .maybeSingle()
  return {
    settings: (rel.settings as Record<string, unknown> | null) ?? {},
    overseerName: parent?.name ?? null,
  }
}

/**
 * Standalone resolution by group id — for write-surface enforcement (the
 * group settings action re-resolves to reject overrides of locked keys) and
 * any caller without a loaded context. Also hands back the raw stored
 * columns so the write path applies its changes to exactly the state that
 * was resolved against.
 */
export async function resolveGroupSettingsDal(
  supabase: DbClient,
  groupId: string
): Promise<{
  effective: EffectiveSettings
  columns: { settings: Record<string, unknown>; terminology: Record<string, unknown> }
}> {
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

  const parentSettings = org?.parent_organization_id
    ? await supabase
        .from('parent_organizations')
        .select('settings')
        .eq('id', org.parent_organization_id)
        .maybeSingle()
        .then((r) => (r.data?.settings as Record<string, unknown> | null) ?? null)
    : null

  const columns = {
    settings: (group.settings as Record<string, unknown> | null) ?? {},
    terminology: (group.terminology as Record<string, unknown> | null) ?? {},
  }
  const overseer = await getOverseerTierDal(supabase, groupId)
  const effective = await buildEffectiveSettingsDal(supabase, {
    groupSettings: columns.settings,
    groupTerminology: columns.terminology,
    parentSettings,
    overseerSettings: overseer?.settings ?? null,
  })
  return { effective, columns }
}

/**
 * Which kinds of email can be sent right now: the platform switch is on
 * and the server can send. Pages use it to show or hide the buttons;
 * actions check it again before sending.
 */
export async function getSendableEmailsDal(
  supabase: DbClient
): Promise<Record<EmailOptionKey, boolean>> {
  const { email_options } = await getPlatformSettingsDal(supabase)
  const service = emailServiceFrom(process.env)
  return {
    invite_emails: canSendEmail(email_options, 'invite_emails', service),
    declined_emails: canSendEmail(email_options, 'declined_emails', service),
  }
}

/** Saves the email switches. Platform admins only (RLS); a 0-row update is reported. */
export async function updateEmailOptionsDal(
  supabase: DbClient,
  options: EmailOptions,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await supabase
    .from('platform_settings')
    .update({
      email_options: options,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}

/** Saves the edited email wording (all kinds at once). Platform admins only (RLS). */
export async function updateEmailTemplatesDal(
  supabase: DbClient,
  templates: EmailTemplates,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await supabase
    .from('platform_settings')
    .update({
      email_templates: templates,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}
