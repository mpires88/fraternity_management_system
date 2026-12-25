'use client'

import { CheckCircle2 } from 'lucide-react'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import { Panel } from '@/components/members/member-styles'
import { useInstall } from '@/components/pwa/use-install'
import { installSteps } from '@/lib/utils/install-hint'

/** My settings: how to put the site on a phone's home screen. */
export function InstallCard({ productName }: { productName: string }) {
  const { ready, platform, installed, canPrompt, install } = useInstall()
  return (
    <Panel title="On your phone">
      {ready && installed ? (
        <p className="flex items-center gap-2 text-sm text-foreground">
          <CheckCircle2 size={16} className="text-brand" aria-hidden="true" />
          {productName} is on this device&rsquo;s home screen.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {`Add ${productName} to your phone’s home screen and it opens like an app, with its own icon and no browser bar. It is the same site: nothing to download from a store.`}
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-foreground">
            {installSteps(ready ? platform : 'other').map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {canPrompt && (
            <button type="button" onClick={install} className={`${PILL} ${PILL_BRAND} mt-4`}>
              Add to home screen
            </button>
          )}
        </>
      )}
    </Panel>
  )
}
