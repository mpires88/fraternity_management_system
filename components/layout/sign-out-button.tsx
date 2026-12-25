'use client'

import { LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { forgetPushOnThisDevice } from '@/components/pwa/push-client'
import { createClient } from '@/lib/supabase/client'

/** Sign-out for screens that have no sidebar (the organization and group pickers). */
export function SignOutButton() {
  const router = useRouter()

  async function handleSignOut() {
    // this device stops getting the person's notifications
    await forgetPushOnThisDevice()
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <LogOut size={14} aria-hidden="true" />
      Sign out
    </button>
  )
}
