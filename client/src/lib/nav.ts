import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Contact,
  GraduationCap,
  Home,
  IdCard,
  LifeBuoy,
  MessageSquare,
  Megaphone,
  NotebookPen,
  QrCode,
  Settings,
  ShieldCheck,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@schoolconnect/shared'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: Role[]
  description?: string
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Home', icon: Home, description: "Today's summary" },
      { to: '/attendance', label: 'Attendance', icon: ClipboardCheck, roles: ['student', 'parent'], description: 'Monthly attendance calendar' },
    ],
  },
  {
    title: 'Academics',
    items: [
      { to: '/homework', label: 'Homework', icon: BookOpen, roles: ['student', 'parent'], description: 'Homework and assignments' },
      { to: '/assignments', label: 'Assignments', icon: CalendarClock, roles: ['student', 'parent'], description: 'Upcoming deadlines' },
      { to: '/marks', label: 'Marks', icon: BarChart3, roles: ['student', 'parent'], description: 'Test and quiz results' },
      { to: '/notes', label: 'Notes', icon: NotebookPen, roles: ['student', 'parent'], description: 'Study notes by subject' },
    ],
  },
  {
    title: 'School',
    items: [
      { to: '/notices', label: 'Notices', icon: Megaphone, description: 'Announcements and updates' },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays, description: 'Events, exams and holidays' },
      { to: '/meetings', label: 'Meetings', icon: Users, description: 'Parent-teacher meetings' },
      { to: '/chat', label: 'Chat', icon: MessageSquare, description: 'Message teachers' },
    ],
  },
  {
    title: 'My account',
    items: [
      { to: '/profile', label: 'Student profile', icon: User, description: 'Personal details' },
      { to: '/profile/parent', label: 'Parent info', icon: Contact, roles: ['student', 'parent'], description: 'Guardian contacts' },
      { to: '/profile/id-card', label: 'Student ID card', icon: IdCard, roles: ['student', 'parent'], description: 'Printable student card' },
      { to: '/profile/parent-card', label: 'Parent card', icon: QrCode, roles: ['parent'], description: 'Gate pickup card' },
      { to: '/help', label: 'Help center', icon: LifeBuoy, description: 'FAQs and support' },
      { to: '/settings', label: 'Settings', icon: Settings, description: 'Theme and account' },
    ],
  },
  {
    title: 'Staff tools',
    items: [
      { to: '/teacher', label: 'Teacher tools', icon: GraduationCap, roles: ['teacher', 'admin'], description: 'Attendance, homework, marks' },
      { to: '/admin', label: 'Admin panel', icon: ShieldCheck, roles: ['admin'], description: 'People, classes, notices' },
    ],
  },
]

export function visibleGroups(role: Role): NavGroup[] {
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}

export const bottomNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/homework', label: 'Academics', icon: BookOpen },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/more', label: 'More', icon: Settings },
]
