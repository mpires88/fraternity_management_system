/**
 * Integration status resolution (task 16.6).
 *
 * Presence-only checks over env vars. SECURITY INVARIANT: secret values must
 * never leave this module — only vars listed in a spec's `display` array ever
 * have their VALUE copied into the result; everything else contributes a
 * boolean at most. Secrets live in env vars only, never the DB (§16 decision).
 */
import { EMAIL_FROM } from '@/lib/constants/notifications'

export type IntegrationKey = 'resend' | 's3' | 'sentry' | 'quickbooks'

export type ConfigEntry = { label: string; value: string }

export type IntegrationStatus = {
  key: IntegrationKey
  name: string
  purpose: string
  configured: boolean
  /** Non-secret configuration rows shown in the UI. */
  config: ConfigEntry[]
  /** Env vars that must be set before `configured` flips true. */
  missingEnvVars: string[]
}

type Env = Record<string, string | undefined>

type IntegrationSpec = {
  key: IntegrationKey
  name: string
  purpose: string
  /** Vars whose PRESENCE is required. Values are never read outside `display`. */
  required: string[]
  /** Non-secret vars safe to show verbatim, with their UI label. */
  display: { label: string; envVar: string }[]
  /** Extra non-secret rows derived from env (e.g. parsed DSN host, defaults). */
  derived?: (env: Env) => ConfigEntry[]
}

const SPECS: IntegrationSpec[] = [
  {
    key: 'resend',
    name: 'Resend',
    purpose: 'Transactional email — due-soon digests and invites.',
    required: ['RESEND_API_KEY'],
    display: [],
    derived: () => [{ label: 'Sender', value: EMAIL_FROM }],
  },
  {
    key: 's3',
    name: 'S3 Storage',
    purpose: 'Off-platform object storage for exports and backups.',
    required: ['S3_BUCKET', 'S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'],
    display: [
      { label: 'Bucket', envVar: 'S3_BUCKET' },
      { label: 'Region', envVar: 'S3_REGION' },
    ],
  },
  {
    key: 'sentry',
    name: 'Sentry',
    purpose: 'Error monitoring for server, edge, and client.',
    required: ['NEXT_PUBLIC_SENTRY_DSN'],
    display: [],
    derived: (env) => {
      const dsn = env.NEXT_PUBLIC_SENTRY_DSN
      if (!dsn) return []
      try {
        return [{ label: 'Ingest host', value: new URL(dsn).host }]
      } catch {
        return []
      }
    },
  },
  {
    key: 'quickbooks',
    name: 'QuickBooks',
    purpose: 'Accounting sync for budgets and reimbursements (future).',
    required: ['QUICKBOOKS_CLIENT_ID', 'QUICKBOOKS_CLIENT_SECRET'],
    display: [{ label: 'Company realm', envVar: 'QUICKBOOKS_REALM_ID' }],
  },
]

export function getIntegrationStatuses(env: Env): IntegrationStatus[] {
  return SPECS.map((spec) => {
    const missingEnvVars = spec.required.filter((name) => !env[name])
    const configured = missingEnvVars.length === 0

    const config: ConfigEntry[] = []
    if (configured) {
      for (const { label, envVar } of spec.display) {
        const value = env[envVar]
        if (value) config.push({ label, value })
      }
      config.push(...(spec.derived?.(env) ?? []))
    }

    return {
      key: spec.key,
      name: spec.name,
      purpose: spec.purpose,
      configured,
      config,
      missingEnvVars,
    }
  })
}
