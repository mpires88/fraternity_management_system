import { describe, expect, it } from 'vitest'
import { getIntegrationStatuses } from './integrations'

function byKey(env: Record<string, string | undefined>) {
  const statuses = getIntegrationStatuses(env)
  return Object.fromEntries(statuses.map((s) => [s.key, s]))
}

describe('getIntegrationStatuses', () => {
  it('S3 fully set shows configured with bucket + region (16.6 accept)', () => {
    const { s3 } = byKey({
      S3_BUCKET: 'chapter-exports',
      S3_REGION: 'us-east-2',
      S3_ACCESS_KEY_ID: 'AKIA-something',
      S3_SECRET_ACCESS_KEY: 'very-secret-value',
    })
    expect(s3.configured).toBe(true)
    expect(s3.missingEnvVars).toHaveLength(0)
    expect(s3.config).toContainEqual({ label: 'Bucket', value: 'chapter-exports' })
    expect(s3.config).toContainEqual({ label: 'Region', value: 'us-east-2' })
  })

  it('QuickBooks unset shows not-configured with env hints (16.6 accept)', () => {
    const { quickbooks } = byKey({})
    expect(quickbooks.configured).toBe(false)
    expect(quickbooks.missingEnvVars).toEqual(['QUICKBOOKS_CLIENT_ID', 'QUICKBOOKS_CLIENT_SECRET'])
    expect(quickbooks.config).toHaveLength(0)
  })

  it('partial S3 lists exactly the missing vars', () => {
    const { s3 } = byKey({ S3_BUCKET: 'chapter-exports' })
    expect(s3.configured).toBe(false)
    expect(s3.missingEnvVars).toEqual(['S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'])
    // Non-secret values are withheld until the integration is fully configured
    expect(s3.config).toHaveLength(0)
  })

  it('never copies a secret value into the result (16.6 accept)', () => {
    const secrets = ['re_live_abc123', 'sk-secret-s3', 'qb-client-secret', 'qb-client-id']
    const serialized = JSON.stringify(
      getIntegrationStatuses({
        RESEND_API_KEY: secrets[0],
        S3_BUCKET: 'b',
        S3_REGION: 'r',
        S3_ACCESS_KEY_ID: 'AKIA-visible-never',
        S3_SECRET_ACCESS_KEY: secrets[1],
        NEXT_PUBLIC_SENTRY_DSN: 'https://dsnpublickey@o123.ingest.sentry.io/456',
        QUICKBOOKS_CLIENT_ID: secrets[3],
        QUICKBOOKS_CLIENT_SECRET: secrets[2],
      })
    )
    for (const secret of secrets) {
      expect(serialized).not.toContain(secret)
    }
    expect(serialized).not.toContain('AKIA-visible-never')
    expect(serialized).not.toContain('dsnpublickey')
  })

  it('sentry shows the ingest host, not the DSN', () => {
    const { sentry } = byKey({
      NEXT_PUBLIC_SENTRY_DSN: 'https://dsnpublickey@o123.ingest.sentry.io/456',
    })
    expect(sentry.configured).toBe(true)
    expect(sentry.config).toEqual([{ label: 'Ingest host', value: 'o123.ingest.sentry.io' }])
  })

  it('sentry with a malformed DSN is configured with no config rows', () => {
    const { sentry } = byKey({ NEXT_PUBLIC_SENTRY_DSN: 'not-a-url' })
    expect(sentry.configured).toBe(true)
    expect(sentry.config).toHaveLength(0)
  })

  it('resend shows the shared sender constant when configured', () => {
    const { resend } = byKey({ RESEND_API_KEY: 're_live_abc123' })
    expect(resend.configured).toBe(true)
    expect(resend.config).toEqual([
      { label: 'Sender', value: 'Chapter Platform <notifications@notifications.example.com>' },
    ])
  })

  it('empty env yields all four integrations, none configured', () => {
    const statuses = getIntegrationStatuses({})
    expect(statuses.map((s) => s.key)).toEqual(['resend', 's3', 'sentry', 'quickbooks'])
    expect(statuses.every((s) => !s.configured)).toBe(true)
  })
})
