import { redirect } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { isPlatformAdmin } from '@/lib/auth/org-context'
import { createClient } from '@/lib/supabase/server'
import { getIntegrationStatuses } from '@/lib/utils/integrations'

// Env status has no RLS floor beneath it, so the page gates itself in
// addition to the layout.
export default async function IntegrationsPage() {
  const supabase = await createClient()
  if (!(await isPlatformAdmin(supabase))) redirect('/')

  const statuses = getIntegrationStatuses(process.env)

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Read-only status derived from environment variables. Secrets are configured on the server
          and never shown here.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {statuses.map((s) => (
          <Card key={s.key}>
            <CardContent className="pt-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{s.name}</p>
                {s.configured ? (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-success/15 text-success">
                    ✓ Configured
                  </span>
                ) : (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    ✗ Not configured
                  </span>
                )}
              </div>

              <p className="text-xs text-muted-foreground">{s.purpose}</p>

              {s.config.length > 0 && (
                <dl className="space-y-1">
                  {s.config.map((row) => (
                    <div key={row.label} className="flex items-baseline gap-2 text-xs">
                      <dt className="text-muted-foreground shrink-0">{row.label}:</dt>
                      <dd className="font-mono text-foreground truncate">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {s.missingEnvVars.length > 0 && (
                <p className="text-xs text-muted-foreground border-t border-border pt-2">
                  Set{' '}
                  {s.missingEnvVars.map((v, i) => (
                    <span key={v}>
                      {i > 0 && (i === s.missingEnvVars.length - 1 ? ' and ' : ', ')}
                      <code className="font-mono text-foreground">{v}</code>
                    </span>
                  ))}{' '}
                  in the server environment to enable.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
