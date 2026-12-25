import {
  LayoutDashboard, Clock, Calendar, HeartPulse, Repeat2, CalendarOff,
  Server, Users, GitBranch, CalendarDays, Star, Sparkles, type LucideIcon,
} from 'lucide-react'

export type NavItem = { path: string; icon: LucideIcon; ar: string; en: string }

/** Every page of the app: the sidebar, the page titles and the overview links read this list. */
export const NAV: NavItem[] = [
  { path: '/overview',         icon: LayoutDashboard, ar: 'نظرة عامة',         en: 'Overview' },
  { path: '/schedule',         icon: CalendarDays,    ar: 'الجدول',            en: 'Schedule' },
  { path: '/ai-schedule',      icon: Sparkles,        ar: 'الجدول الذكي',      en: 'Smart schedule' },
  { path: '/permissions',      icon: Clock,           ar: 'ساعات الإذن',       en: 'Permission hours' },
  { path: '/annual-leave',     icon: Calendar,        ar: 'الإجازة السنوية',   en: 'Annual leave' },
  { path: '/sick-leave',       icon: HeartPulse,      ar: 'الإجازة المرضية',   en: 'Sick leave' },
  { path: '/instead-of',       icon: Repeat2,         ar: 'بدلاً من',          en: 'Instead of' },
  { path: '/day-off',          icon: CalendarOff,     ar: 'عمل يوم الإجازة',   en: 'Working on day off' },
  { path: '/branch-technical', icon: Server,          ar: 'البنية التقنية',    en: 'Branch tech' },
  { path: '/employees',        icon: Users,           ar: 'الموظفون',          en: 'Employees' },
  { path: '/branches',         icon: GitBranch,       ar: 'الفروع والتواجد',   en: 'Branches and staff' },
  { path: '/evaluation',       icon: Star,            ar: 'التقييمات',         en: 'Evaluations' },
]
