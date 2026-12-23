import { AppearanceCard } from '@/components/my-settings/appearance-card'
import { PersonalTimeZoneCard } from '@/components/my-settings/personal-time-zone-card'
import { SignInEmailCard } from '@/components/my-settings/sign-in-email-card'
import { getAuthUser } from '@/lib/supabase/server'

/** Settings that follow the person, not the group. The group layout has already checked sign-in. */
export default async function MySettingsPage() {
  const user = await getAuthUser()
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
        <AppearanceCard />
      </div>
    </div>
  )
}
