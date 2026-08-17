import { PlatformSettingsForm } from '@/components/platform-admin/platform-settings-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getPlatformSettingsForEditDal } from '@/dal/platform-settings'
import { createClient } from '@/lib/supabase/server'

export default async function PlatformSettingsPage() {
  const supabase = await createClient()
  const settings = await getPlatformSettingsForEditDal(supabase)
  const planDefaults = settings.plan_defaults

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Platform Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Product identity and the platform-tier defaults every tenant inherits. Last updated{' '}
          {new Date(settings.updated_at).toLocaleString('en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
          .
        </p>
      </div>

      <PlatformSettingsForm settings={settings} />

      <Card>
        <CardHeader>
          <CardTitle>Billing</CardTitle>
          <CardDescription>
            Groundwork only — a read-only view of <code>plan_defaults</code>. No billing tables, no
            payment processing, and nothing on the platform writes this yet (§12 liability
            guardrail).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!planDefaults || Object.keys(planDefaults).length === 0 ? (
            <p className="text-sm text-muted-foreground">No plan defaults configured.</p>
          ) : (
            <dl className="space-y-1.5">
              {Object.entries(planDefaults).map(([key, value]) => (
                <div key={key} className="flex items-baseline gap-3 text-sm">
                  <dt className="font-mono text-xs text-muted-foreground">{key}</dt>
                  <dd className="text-foreground">{JSON.stringify(value)}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
