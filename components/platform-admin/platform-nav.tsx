'use client'

import {
  ArrowLeft,
  Building,
  Building2,
  ClipboardList,
  CreditCard,
  Hash,
  Home,
  LayoutDashboard,
  Link2,
  MessageSquareText,
  Plug,
  PlusCircle,
  Settings,
  ShieldCheck,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BrandLogo } from '@/components/shared/brand-logo'

const SECTIONS = [
  {
    label: 'Overview',
    items: [{ label: 'Overview', href: '/platform-admin', icon: LayoutDashboard, exact: true }],
  },
  {
    label: 'Organizations',
    items: [
      { label: 'Nationals', href: '/platform-admin/national-orgs', icon: Building2 },
      { label: 'Chapters', href: '/platform-admin/chapters', icon: Building },
      { label: 'Set up a chapter', href: '/platform-admin/onboarding', icon: PlusCircle },
      { label: 'Relationships', href: '/platform-admin/relationships', icon: Link2 },
      { label: 'Address codes', href: '/platform-admin/codes', icon: Hash },
      { label: 'Houses', href: '/platform-admin/facilities', icon: Home },
    ],
  },
  {
    label: 'Platform',
    items: [
      { label: 'Feedback', href: '/platform-admin/feedback', icon: MessageSquareText },
      { label: 'Subscriptions', href: '/platform-admin/subscriptions', icon: CreditCard },
      { label: 'Administrators', href: '/platform-admin/admins', icon: ShieldCheck },
      { label: 'Integrations', href: '/platform-admin/integrations', icon: Plug },
      { label: 'Settings', href: '/platform-admin/settings', icon: Settings },
      { label: 'Build progress', href: '/platform-admin/progress', icon: ClipboardList },
    ],
  },
]

/** Side panel for the platform admin area, matching the app's own sidebar. */
const FEEDBACK_HREF = '/platform-admin/feedback'

function NewCount({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-auto rounded-full bg-brand px-1.5 text-[11px] leading-5 font-semibold text-brand-foreground tabular-nums">
      <span className="sr-only">New: </span>
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function PlatformNav({ newFeedback = 0 }: { newFeedback?: number }) {
  const pathname = usePathname()
  return (
    <aside className="hidden h-screen w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="border-b border-sidebar-border px-3 py-3">
        <BrandLogo />
        <p className="mt-1.5 px-0.5 text-xs text-muted-foreground">Platform admin</p>
      </div>
      <nav aria-label="Platform admin" className="flex-1 overflow-y-auto px-2 py-2">
        {SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active =
                  'exact' in item && item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname?.startsWith(`${item.href}/`)
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                      active
                        ? 'bg-brand/10 font-medium text-brand'
                        : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {item.label}
                    {item.href === FEEDBACK_HREF && <NewCount count={newFeedback} />}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border px-2 py-3">
        <Link
          href="/home"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to the app
        </Link>
      </div>
    </aside>
  )
}

/** Phone and narrow screens: the same links as a scrolling row. */
export function PlatformNavBar({ newFeedback = 0 }: { newFeedback?: number }) {
  const pathname = usePathname()
  const items = SECTIONS.flatMap((s) => s.items)
  return (
    <nav
      aria-label="Platform admin"
      className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border bg-background px-3 py-2 md:hidden"
    >
      <Link
        href="/home"
        aria-label="Back to the app"
        className="flex shrink-0 items-center rounded-full border border-border px-2.5 text-muted-foreground"
      >
        <ArrowLeft size={15} aria-hidden="true" />
      </Link>
      {items.map((item) => {
        const active =
          'exact' in item && item.exact
            ? pathname === item.href
            : pathname === item.href || pathname?.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap ${
              active ? 'border-brand bg-brand/10 text-brand' : 'border-border text-foreground'
            }`}
          >
            {item.label}
            {item.href === FEEDBACK_HREF && newFeedback > 0 && (
              <span className="ml-1.5 tabular-nums text-brand">
                {newFeedback > 99 ? '99+' : newFeedback}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
