import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/admin/settings-card'
import { EmailSettingsCard } from '@/components/platform-admin/email-settings-card'
import { PageHeader } from '@/components/platform-admin/pa-ui'
import { PlatformSettingsForm } from '@/components/platform-admin/platform-settings-form'
import { PushSettingsCard } from '@/components/platform-admin/push-settings-card'
import { getPlatformSettingsForEditDal } from '@/dal/platform-settings'
import { getPushEnabledDal } from '@/dal/push'
import { createClient } from '@/lib/supabase/server'
import { pushServiceFrom, pushServiceGap } from '@/lib/utils/push'
import { emailServiceFrom, emailServiceGap } from '@/lib/utils/site-email'

export default async function PlatformSettingsPage() {
  const supabase = await createClient()
  const settings = await getPlatformSettingsForEditDal(supabase)
  const planDefaults = settings.plan_defaults

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Settings"
        description={`The product name and the defaults every chapter starts with. Last changed ${new Date(
          settings.updated_at
        ).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.`}
      />

      <PlatformSettingsForm settings={settings} />

      <EmailSettingsCard
        options={settings.email_options}
        templates={settings.email_templates}
        productName={settings.product_name}
        gap={emailServiceGap(emailServiceFrom(process.env))}
      />

      <PushSettingsCard
        enabled={await getPushEnabledDal(supabase)}
        gap={pushServiceGap(pushServiceFrom(process.env))}
      />

      <Card>
        <CardHeader>
          <CardTitle>Billing</CardTitle>
          <CardDescription>
            View only for now. The platform does not take payments, and nothing uses these values
            yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!planDefaults || Object.keys(planDefaults).length === 0 ? (
            <p className="text-sm text-muted-foreground">No plan defaults have been set.</p>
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
