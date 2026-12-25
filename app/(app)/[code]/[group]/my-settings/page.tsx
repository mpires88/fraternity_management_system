import { AppearanceCard } from '@/components/my-settings/appearance-card'
import { DevicesCard } from '@/components/my-settings/devices-card'
import { InstallCard } from '@/components/my-settings/install-card'
import { PasswordCard } from '@/components/my-settings/password-card'
import { PersonalTimeZoneCard } from '@/components/my-settings/personal-time-zone-card'
import { PushCard } from '@/components/my-settings/push-card'
import { SignInEmailCard } from '@/components/my-settings/sign-in-email-card'
import { getMySessionsDal } from '@/dal/account'
import { getPushEnabledDal } from '@/dal/push'
import { PRODUCT_NAME } from '@/lib/constants/product'
import { createClient, getAuthUser } from '@/lib/supabase/server'
import { canSendPush, pushServiceFrom } from '@/lib/utils/push'

/** Settings that follow the person, not the group. The group layout has already checked sign-in. */
export default async function MySettingsPage() {
  const user = await getAuthUser()
  const supabase = await createClient()
  const sessions = user ? await getMySessionsDal(supabase) : []
  // Phone notifications are offered only when the site switch is on and the
  // server can send (Phase 27.3); otherwise the card just says so.
  const pushAvailable =
    !!user && canSendPush(await getPushEnabledDal(supabase), pushServiceFrom(process.env))
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? ''
  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="mb-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          My settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          How the app works for you, whichever group you are in.
        </p>
      </div>
      <div className="max-w-3xl space-y-5">
        <PersonalTimeZoneCard />
        {user?.email && <SignInEmailCard email={user.email} />}
        {user?.email && (
          <PasswordCard otherDevices={sessions.filter((d) => !d.is_current).length} />
        )}
        {user && <DevicesCard sessions={sessions} />}
        <AppearanceCard />
        <InstallCard productName={PRODUCT_NAME} />
        {user && <PushCard available={pushAvailable} vapidPublicKey={vapidPublicKey} />}
      </div>
    </div>
  )
}
