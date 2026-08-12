'use client'

import {
  Calendar,
  ChevronDown,
  CircleUser,
  ClipboardCheck,
  FileText,
  GitBranch,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Shield,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AdminSwitcher } from '@/components/layout/admin-switcher'
import { NotificationBell } from '@/components/layout/notification-bell'
import { ThemeSelector } from '@/components/layout/theme-selector'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { useOrg } from '@/lib/context/org-context'
import { createClient } from '@/lib/supabase/client'
import { isEnabled } from '@/lib/utils/features'

type NavItem = {
  label: string
  href: string
  icon: React.ReactNode
  locked?: boolean
}

type NavSection = {
  label: string
  items: NavItem[]
}

const STORAGE_KEY = 'sidebar-collapsed'

export function AppSidebar() {
  const { parentOrg, org, group, person, allGroups, switchGroup, permissions, isPlatformAdmin } =
    useOrg()
  const pathname = usePathname()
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

  const base = parentOrg
    ? `/${parentOrg.slug}/${org.slug}/${group.slug}`
    : `/${org.slug}/${org.slug}/${group.slug}`

  const recruitmentLabel =
    (group.terminology as Record<string, string> | null)?.recruitment ?? 'Recruitment'

  const sections: NavSection[] = [
    {
      label: 'Overview',
      items: [
        { label: 'Dashboard', href: `${base}/dashboard`, icon: <LayoutDashboard size={16} /> },
      ],
    },
    {
      label: 'Chapter',
      items: [
        { label: 'Requirements', href: `${base}/requirements`, icon: <ClipboardCheck size={16} /> },
        {
          label: 'Events',
          href: `${base}/events`,
          icon: <Calendar size={16} />,
          locked: !isEnabled(group, 'events'),
        },
        {
          label: recruitmentLabel,
          href: `${base}/recruitment`,
          icon: <UserPlus size={16} />,
          locked: !isEnabled(group, 'recruitment'),
        },
        { label: 'Polls', href: `${base}/polls`, icon: <Vote size={16} /> },
        { label: 'Documents', href: `${base}/documents`, icon: <FileText size={16} /> },
      ],
    },
    {
      label: 'Members',
      items: [
        {
          label: 'Roster',
          href: `${base}/members`,
          icon: <Users size={16} />,
          locked: !isEnabled(group, 'members'),
        },
        {
          label: 'Subgroups',
          href: `${base}/subgroups`,
          icon: <GitBranch size={16} />,
          locked: !isEnabled(group, 'subgroups'),
        },
      ],
    },
    {
      label: 'Operations',
      items: [
        {
          label: 'Housing',
          href: `${base}/housing`,
          icon: <Home size={16} />,
          locked: !isEnabled(group, 'house'),
        },
        {
          label: 'Budget',
          href: `${base}/budget`,
          icon: <Wallet size={16} />,
          locked: !isEnabled(group, 'budget'),
        },
        {
          label: 'Reimbursements',
          href: `${base}/reimbursements`,
          icon: <Receipt size={16} />,
          locked: !isEnabled(group, 'budget'),
        },
        {
          label: 'Issues',
          href: `${base}/issues`,
          icon: <Wrench size={16} />,
          locked: !isEnabled(group, 'issues'),
        },
      ],
    },
  ]

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <aside
      className={`flex flex-col shrink-0 bg-sidebar border-r border-sidebar-border h-screen transition-[width] duration-200 ${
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
                alt={group.name}
                className="w-7 h-7 rounded object-contain"
              />
            ) : (
              <div className="w-7 h-7 rounded bg-brand flex items-center justify-center text-brand-foreground text-xs font-bold">
                {group.name.charAt(0)}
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
                    alt={group.name}
                    className="w-7 h-7 rounded object-contain shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded bg-brand flex items-center justify-center text-brand-foreground text-xs font-bold shrink-0">
                    {group.name.charAt(0)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-sidebar-foreground truncate">
                    {group.name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{parentOrg?.name}</p>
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
              .filter((m) => m.group.id !== org.id)
              .map((m) => (
                <button
                  key={m.group.id}
                  onClick={() => {
                    setSwitcherOpen(false)
                    switchGroup(m.group.slug, m.orgSlug, m.parentSlug ?? undefined)
                  }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-accent transition-colors"
                >
                  <div className="w-6 h-6 rounded bg-muted flex items-center justify-center text-muted-foreground text-xs font-bold shrink-0">
                    {m.group.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{m.group.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {m.group.group_type ?? 'group'}
                    </p>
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
        {sections.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground/60">
                {section.label}
              </p>
            )}
            {collapsed && section.label !== 'Overview' && (
              <div className="h-px bg-sidebar-border mx-1 my-1.5" />
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  collapsed={collapsed}
                />
              ))}
            </div>
          </div>
        ))}

        {/* Admin */}
        {permissions.access_level === 'full' && (
          <div>
            {!collapsed && (
              <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground/60">
                Admin
              </p>
            )}
            {collapsed && <div className="h-px bg-sidebar-border mx-1 my-1.5" />}
            <SidebarLink
              item={{ label: 'Settings', href: `${base}/admin`, icon: <Settings size={16} /> }}
              pathname={pathname}
              collapsed={collapsed}
            />
          </div>
        )}

        {isPlatformAdmin && (
          <div>
            {collapsed && <div className="h-px bg-sidebar-border mx-1 my-1.5" />}
            <SidebarLink
              item={{
                label: 'Platform Admin',
                href: '/platform-admin',
                icon: <Shield size={16} />,
              }}
              pathname={pathname}
              collapsed={collapsed}
            />
          </div>
        )}
      </nav>

      {/* User footer */}
      <div className={`py-3 border-t border-sidebar-border ${collapsed ? 'px-2' : 'px-4'}`}>
        <div className={`flex items-center gap-2 mb-2 ${collapsed ? 'justify-center' : ''}`}>
          <Link
            href={`${base}/profile`}
            title={collapsed ? person.full_name : undefined}
            className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-muted-foreground shrink-0 hover:ring-2 hover:ring-brand/30 transition-shadow"
          >
            {person.full_name.charAt(0)}
          </Link>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0">
                <Link
                  href={`${base}/profile`}
                  className="text-sm font-medium text-sidebar-foreground truncate hover:text-brand transition-colors block"
                >
                  {person.full_name}
                </Link>
              </div>
              <NotificationBell />
            </>
          )}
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
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <ThemeSelector
                orgPrimaryColor={parentOrg?.primary_color ?? null}
                orgSecondaryColor={parentOrg?.secondary_color ?? null}
              />
            </div>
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
  pathname,
  collapsed,
}: {
  item: NavItem
  pathname: string
  collapsed: boolean
}) {
  if (item.locked) {
    return (
      <div
        title={
          collapsed
            ? `${item.label} (locked)`
            : `${item.label} is turned off — an admin can enable it in Settings › Features`
        }
        className={`flex items-center gap-2.5 rounded-md text-sm text-muted-foreground/45 cursor-default select-none ${
          collapsed ? 'justify-center py-2 px-0' : 'px-2.5 py-1.5'
        }`}
      >
        {item.icon}
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
        {!collapsed && <Lock size={12} className="shrink-0 opacity-80" aria-label="Locked" />}
      </div>
    )
  }

  const active = pathname.startsWith(item.href)
  return (
    <Link
      href={item.href}
      title={collapsed ? item.label : undefined}
      className={`flex items-center gap-2.5 rounded-md text-sm transition-colors ${
        active
          ? 'bg-brand/10 text-brand font-medium'
          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
      } ${collapsed ? 'justify-center py-2 px-0' : 'px-2.5 py-1.5'}`}
    >
      {item.icon}
      {!collapsed && item.label}
    </Link>
  )
}
