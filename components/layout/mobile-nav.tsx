'use client'

import { CircleUser, LogOut, MoreHorizontal, SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { FeedbackButton } from '@/components/layout/feedback-panel'
import { NavIcon } from '@/components/layout/nav-icons'
import { NotificationBell } from '@/components/layout/notification-bell'
import { useNavigation } from '@/components/layout/use-navigation'
import { forgetPushOnThisDevice } from '@/components/pwa/push-client'
import { useOrg } from '@/lib/context/org-context'
import { createClient } from '@/lib/supabase/client'
import { groupNamesFromContext } from '@/lib/utils/group-names'
import { isNavActive, navHref } from '@/lib/utils/navigation'

/** Phone-only header: which group you are in, and notifications. */
export function MobileTopBar() {
  const { group, org, parentOrg, allGroups } = useOrg()
  const names = groupNamesFromContext({ group, org, parentOrg, allGroups })
  return (
    <header className="md:hidden flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border bg-background shrink-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">{names.short}</p>
        {names.context && (
          <p className="text-[11px] text-muted-foreground truncate">{names.context}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <FeedbackButton groupId={group.id} />
        <NotificationBell placement="below" />
      </div>
    </header>
  )
}

/** Phone-only bottom bar. During the rush period it gains a Rush tab. */
export function MobileBottomBar() {
  const { nav, base } = useNavigation()
  const { person, allGroups, group, switchGroup } = useOrg()
  const pathname = usePathname()
  const router = useRouter()
  const [moreOpen, setMoreOpen] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: close the sheet on every navigation
  useEffect(() => setMoreOpen(false), [pathname])

  async function handleSignOut() {
    // this device stops getting the person's notifications
    await forgetPushOnThisDevice()
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const moreActive = nav.more.some((i) => isNavActive(i, base, pathname))
  const otherGroups = allGroups.filter((m) => m.group.id !== group.id)
  const tabClass = (active: boolean) =>
    `flex flex-col items-center gap-0.5 py-2 text-[11px] ${
      active ? 'text-brand font-semibold' : 'text-muted-foreground'
    }`

  return (
    <>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMoreOpen(false)}
          />
          <div
            role="dialog"
            aria-label="More"
            className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-background border-t border-border p-4 pb-6"
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-foreground">More</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="p-1.5 text-muted-foreground"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {nav.more.map((item) => (
                <Link
                  key={item.key}
                  href={navHref(item, base)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border border-border px-2 py-3 text-xs text-center ${
                    isNavActive(item, base, pathname)
                      ? 'bg-brand/10 text-brand font-medium'
                      : 'text-foreground'
                  }`}
                >
                  <NavIcon navKey={item.key} size={20} />
                  {item.label}
                </Link>
              ))}
            </div>

            {otherGroups.length > 0 && (
              <div className="mt-4">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                  Switch group
                </p>
                {otherGroups.map((m) => (
                  <button
                    type="button"
                    key={m.group.id}
                    onClick={() => switchGroup(m.group.slug, m.orgCode)}
                    className="flex items-center gap-2.5 w-full py-2 text-left text-sm text-foreground"
                  >
                    <span className="w-7 h-7 rounded bg-muted grid place-items-center text-xs font-bold text-muted-foreground">
                      {m.group.name.charAt(0)}
                    </span>
                    {m.group.name}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-3">
              <Link
                href={`${base}/profile`}
                className="flex items-center gap-2 text-sm text-foreground min-w-0"
              >
                <CircleUser size={18} className="shrink-0" />
                <span className="truncate">{person.full_name}</span>
              </Link>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={`${base}/my-settings`}
                  aria-label="My settings"
                  className="p-1.5 text-muted-foreground"
                >
                  <SlidersHorizontal size={16} />
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 text-sm text-muted-foreground px-2 py-1.5"
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Primary"
        className="md:hidden grid auto-cols-fr grid-flow-col border-t border-border bg-background shrink-0 pb-[env(safe-area-inset-bottom)]"
      >
        {nav.bottom.map((item) => (
          <Link
            key={item.key}
            href={navHref(item, base)}
            className={tabClass(!moreOpen && isNavActive(item, base, pathname))}
          >
            <NavIcon navKey={item.key} size={20} />
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={tabClass(moreOpen || moreActive)}
        >
          <MoreHorizontal size={20} aria-hidden="true" />
          More
        </button>
      </nav>
    </>
  )
}
