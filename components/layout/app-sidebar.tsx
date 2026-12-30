'use client'

import { ChevronDown, CircleUser, LogOut, Menu, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AdminSwitcher } from '@/components/layout/admin-switcher'
import { NavIcon } from '@/components/layout/nav-icons'
import { NotificationBell } from '@/components/layout/notification-bell'
import { useNavigation } from '@/components/layout/use-navigation'
import { forgetPushOnThisDevice } from '@/components/pwa/push-client'
import { useOrg } from '@/lib/context/org-context'
import { createClient } from '@/lib/supabase/client'
import { chapterName, groupNamesFromContext } from '@/lib/utils/group-names'
import { isNavActive, type NavItem, navHref } from '@/lib/utils/navigation'

const STORAGE_KEY = 'sidebar-collapsed'

export function AppSidebar() {
  const { parentOrg, org, group, person, allGroups, switchGroup, isPlatformAdmin } = useOrg()
  const { nav, base } = useNavigation()
  const pathname = usePathname()
  const names = groupNamesFromContext({ group, org, parentOrg, allGroups })
  const primaryGroupName = allGroups.find(
    (m) => m.group.organization_id === org.id && m.group.is_primary
  )?.group.name
  const router = useRouter()
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(localStorage.getItem(STORAGE_KEY) === '1')
  }, [])

  function toggleCollapsed() {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  }

  /** Same-organization groups get the chapter wording; others keep their own name. */
  function switcherName(g: typeof group) {
    return g.organization_id === org.id && g.is_primary ? chapterName(org.name, g.name) : g.name
  }

  async function handleSignOut() {
    // this device stops getting the person's notifications
    await forgetPushOnThisDevice()
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 bg-sidebar border-r border-sidebar-border h-screen transition-[width] duration-200 ${
        collapsed ? 'w-14' : 'w-56'
      }`}
    >
      {/* Org header / switcher */}
      <div className="px-3 py-3 border-b border-sidebar-border relative">
        <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : ''}`}>
          {collapsed ? (
            parentOrg?.logo_url ? (
              // biome-ignore lint/performance/noImgElement: external URL, domain unknown at build time
              <img
                src={parentOrg.logo_url}
                alt={names.full}
                className="w-7 h-7 rounded object-contain"
              />
            ) : (
              <div className="w-7 h-7 rounded bg-brand flex items-center justify-center text-brand-foreground text-xs font-bold">
                {names.short.charAt(0)}
              </div>
            )
          ) : (
            <>
              <button
                onClick={() => allGroups.length > 1 && setSwitcherOpen(!switcherOpen)}
                className="flex items-center gap-2 flex-1 min-w-0 text-left"
              >
                {parentOrg?.logo_url ? (
                  // biome-ignore lint/performance/noImgElement: external URL, domain unknown at build time
                  <img
                    src={parentOrg.logo_url}
                    alt={names.full}
                    className="w-7 h-7 rounded object-contain shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded bg-brand flex items-center justify-center text-brand-foreground text-xs font-bold shrink-0">
                    {names.short.charAt(0)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold leading-tight text-sidebar-foreground line-clamp-2">
                    {names.short}
                  </p>
                  {names.context && (
                    <p className="text-xs text-muted-foreground truncate">{names.context}</p>
                  )}
                </div>
                {allGroups.length > 1 && (
                  <ChevronDown
                    size={14}
                    className={`text-muted-foreground shrink-0 transition-transform ${switcherOpen ? 'rotate-180' : ''}`}
                  />
                )}
              </button>
              <button
                onClick={toggleCollapsed}
                className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors shrink-0"
                title="Collapse sidebar"
              >
                <Menu size={16} />
              </button>
            </>
          )}
        </div>

        {switcherOpen && !collapsed && (
          <div className="absolute left-2 right-2 top-full mt-1 bg-popover border border-border rounded-lg shadow-lg z-50 py-1">
            {allGroups
              .filter((m) => m.group.id !== group.id)
              .map((m) => (
                <button
                  key={m.group.id}
                  onClick={() => {
                    setSwitcherOpen(false)
                    switchGroup(m.group.slug, m.orgCode)
                  }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-accent transition-colors"
                >
                  <div className="w-6 h-6 rounded bg-muted flex items-center justify-center text-muted-foreground text-xs font-bold shrink-0">
                    {switcherName(m.group).charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{switcherName(m.group)}</p>
                    {m.group.organization_id === org.id && !m.group.is_primary && (
                      <p className="text-xs text-muted-foreground truncate">
                        {chapterName(org.name, primaryGroupName)}
                      </p>
                    )}
                  </div>
                </button>
              ))}
          </div>
        )}
      </div>

      {isPlatformAdmin && !collapsed && <AdminSwitcher />}

      {/* Hamburger below logo when collapsed */}
      {collapsed && (
        <div className="flex justify-center py-1.5 border-b border-sidebar-border">
          <button
            onClick={toggleCollapsed}
            className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
            title="Expand sidebar"
          >
            <Menu size={16} />
          </button>
        </div>
      )}

      {/* Nav */}
      <nav className={`flex-1 overflow-y-auto py-2 ${collapsed ? 'px-1.5' : 'px-2'}`}>
        {nav.sections.map((section, index) => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground/80">
                {section.label}
              </p>
            )}
            {collapsed && index > 0 && <div className="h-px bg-sidebar-border mx-1 my-1.5" />}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <SidebarLink
                  key={item.key}
                  item={item}
                  base={base}
                  pathname={pathname}
                  collapsed={collapsed}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className={`py-3 border-t border-sidebar-border ${collapsed ? 'px-2' : 'px-4'}`}>
        <div className={`flex items-center gap-2 mb-2 ${collapsed ? 'flex-col' : ''}`}>
          <Link
            href={`${base}/profile`}
            title={collapsed ? person.full_name : undefined}
            className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-muted-foreground shrink-0 hover:ring-2 hover:ring-brand/30 transition-shadow"
          >
            {person.full_name.charAt(0)}
          </Link>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <Link
                href={`${base}/profile`}
                className="text-sm font-medium text-sidebar-foreground truncate hover:text-brand transition-colors block"
              >
                {person.full_name}
              </Link>
            </div>
          )}
          {/* Always rendered, in the same slot, so collapsing neither hides
              unread notifications nor refetches them. */}
          <NotificationBell />
        </div>
        {!collapsed && (
          <>
            <Link
              href={`${base}/profile`}
              className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors mb-1"
            >
              <CircleUser size={13} />
              My Profile
            </Link>
            <Link
              href={`${base}/my-settings`}
              className="flex items-center gap-2 w-full px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors mb-1"
            >
              <SlidersHorizontal size={13} />
              My settings
            </Link>
          </>
        )}
        <button
          onClick={handleSignOut}
          title={collapsed ? 'Sign out' : undefined}
          className={`flex items-center gap-2 w-full py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors ${
            collapsed ? 'justify-center px-0' : 'px-2'
          }`}
        >
          <LogOut size={13} />
          {!collapsed && 'Sign out'}
        </button>
      </div>
    </aside>
  )
}

function SidebarLink({
  item,
  base,
  pathname,
  collapsed,
}: {
  item: NavItem
  base: string
  pathname: string
  collapsed: boolean
}) {
  const active = isNavActive(item, base, pathname)
  return (
    <Link
      href={navHref(item, base)}
      title={collapsed ? item.label : undefined}
      className={`flex items-center gap-2.5 rounded-md text-sm transition-colors ${
        active
          ? 'bg-brand/10 text-brand font-medium'
          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
      } ${collapsed ? 'justify-center py-2 px-0' : 'px-2.5 py-1.5'}`}
    >
      <NavIcon navKey={item.key} />
      {!collapsed && item.label}
    </Link>
  )
}
