import { redirect } from 'next/navigation'
import { PA_PANEL, PA_PILL, PageHeader } from '@/components/platform-admin/pa-ui'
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
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Which outside services are connected. These are set up on the server, so this page is view only and never shows a secret."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {statuses.map((s) => (
          <div key={s.key} className={`${PA_PANEL} space-y-3 p-5`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">{s.name}</p>
              {s.configured ? (
                <span className={`${PA_PILL} bg-success/15 text-success`}>Connected</span>
              ) : (
                <span className={`${PA_PILL} bg-muted text-muted-foreground`}>Not connected</span>
              )}
            </div>

            <p className="text-[13px] text-muted-foreground">{s.purpose}</p>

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
                on the server to connect it.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
