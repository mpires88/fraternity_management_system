import {
  BadgeCheck,
  Calendar,
  ClipboardCheck,
  Eye,
  FileText,
  GitBranch,
  Home,
  LayoutDashboard,
  Receipt,
  Settings,
  Shield,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
} from 'lucide-react'
import type { NavKey } from '@/lib/utils/navigation'

const ICONS: Record<NavKey, typeof Home> = {
  home: LayoutDashboard,
  requirements: ClipboardCheck,
  events: Calendar,
  recruitment: UserPlus,
  polls: Vote,
  documents: FileText,
  members: Users,
  officers: BadgeCheck,
  oversight: Eye,
  subgroups: GitBranch,
  housing: Home,
  budget: Wallet,
  reimbursements: Receipt,
  issues: Wrench,
  admin: Settings,
  'platform-admin': Shield,
}

export function NavIcon({ navKey, size = 16 }: { navKey: NavKey; size?: number }) {
  const Icon = ICONS[navKey]
  return <Icon size={size} aria-hidden="true" />
}
