import * as DialogPrimitive from '@radix-ui/react-dialog'
import { QueryClientContext, useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CircleDot,
  Clock,
  Flag,
  HelpCircle,
  Home,
  Layers,
  Lock,
  LogOut,
  Menu,
  Monitor,
  Moon,
  MoreHorizontal,
  RefreshCw,
  Settings,
  Shield,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react'
import { useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useTheme, type ThemePreference } from '@/app/theme-context'
import { BrandMark } from '@/components/brand/BrandMark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { listMyNotifications } from '@/features/notifications/api'
import { usePwa } from '@/features/pwa/pwa-context'
import { cn } from '@/lib/cn'
import { isSupabaseConfigured } from '@/lib/supabase'

interface NavItem {
  to: string
  label: string
  icon: typeof Home
  exact?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

function useCompactMobileHeader(): boolean {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(max-width: 639px)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia('(max-width: 639px)')
    const onChange = () => setCompact(mql.matches)
    onChange()
    mql.addEventListener?.('change', onChange)
    return () => mql.removeEventListener?.('change', onChange)
  }, [])

  return compact
}

function useUnreadCount(enabled: boolean): number {
  const notificationsQuery = useQuery({
    queryKey: ['my-notifications'],
    queryFn: listMyNotifications,
    enabled,
    staleTime: 60_000,
  })
  return (notificationsQuery.data ?? []).filter((n) => !n.read_at).length
}

function UnreadNotificationsBadge({ enabled }: { enabled: boolean }) {
  const unreadCount = useUnreadCount(enabled)
  if (unreadCount <= 0) return null
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
      {unreadCount > 9 ? '9+' : unreadCount}
      <span className="sr-only"> unread</span>
    </span>
  )
}

function HeaderNotificationBell({ enabled }: { enabled: boolean }) {
  const unreadCount = useUnreadCount(enabled)
  return (
    <Link
      to="/notifications"
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring sm:size-10"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">Notifications</span>
      {unreadCount > 0 ? (
        <span className="absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
          <span className="sr-only">, </span>
          {unreadCount > 9 ? '9+' : unreadCount}
          <span className="sr-only"> unread</span>
        </span>
      ) : null}
    </Link>
  )
}

function SidebarNav({
  isAdmin,
  showNotificationBadge,
  onNavigate,
}: {
  isAdmin: boolean
  showNotificationBadge: boolean
  onNavigate?: () => void
}) {
  const groups: NavGroup[] = [
    {
      label: 'Daily',
      items: [
        { to: '/', label: 'Today', icon: Home, exact: true },
        { to: '/calendar', label: 'Progress & History', icon: CalendarDays },
        { to: '/analytics', label: 'Analytics & Recap', icon: BarChart3 },
      ],
    },
    {
      label: 'Community',
      items: [
        { to: '/community', label: 'Friends', icon: Users },
        { to: '/circles', label: 'Prayer Circles', icon: CircleDot },
        { to: '/challenges', label: 'Challenges', icon: Flag },
        { to: '/notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      label: 'More',
      items: [
        { to: '/prayer-times', label: 'Prayer Times', icon: Clock },
        { to: '/qaza', label: 'Private Qaza', icon: BookOpen },
        { to: '/settings', label: 'Profile & Settings', icon: Settings, exact: true },
        { to: '/settings/privacy', label: 'Privacy & Sharing', icon: Lock },
        { to: '/help', label: 'Install & Help', icon: HelpCircle },
        { to: '/more', label: 'All Options', icon: MoreHorizontal },
        ...(import.meta.env.DEV
          ? [{ to: '/dev/showcase', label: 'UI Showcase (Dev)', icon: Layers }]
          : []),
      ],
    },
    ...(isAdmin
      ? [
          {
            label: 'Administration',
            items: [{ to: '/admin', label: 'Admin Dashboard', icon: Shield }],
          },
        ]
      : []),
  ]

  return (
    <nav
      aria-label="Primary navigation"
      className="flex flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 py-4"
    >
      {groups.map((group) => (
        <div key={group.label} className="space-y-0.5">
          <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-text-muted">
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring lg:min-h-9',
                    isActive
                      ? 'bg-surface-subtle font-medium text-text'
                      : 'text-text-muted hover:bg-surface-subtle/60 hover:text-text',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-primary-text' : 'text-text-muted',
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.to === '/notifications' && showNotificationBadge ? (
                      <UnreadNotificationsBadge enabled={showNotificationBadge} />
                    ) : null}
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function MobileBottomNav() {
  const { pathname } = useLocation()

  const tabs = [
    {
      to: '/',
      label: 'Today',
      icon: Home,
      active: pathname === '/' || pathname === '/dashboard',
    },
    {
      to: '/calendar',
      label: 'Progress',
      icon: BarChart3,
      active: pathname === '/calendar' || pathname === '/analytics',
    },
    {
      to: '/community',
      label: 'Friends',
      icon: Users,
      active: pathname === '/community' || pathname.startsWith('/u/'),
    },
    {
      to: '/circles',
      label: 'Circles',
      icon: CircleDot,
      active: pathname === '/circles' || pathname.startsWith('/circles/'),
    },
    {
      to: '/more',
      label: 'More',
      icon: MoreHorizontal,
      active:
        pathname === '/more' ||
        pathname === '/prayer-times' ||
        pathname === '/qaza' ||
        pathname === '/challenges' ||
        pathname === '/help' ||
        pathname === '/notifications' ||
        pathname.startsWith('/settings') ||
        pathname === '/admin',
    },
  ]

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-sm pb-[max(0.25rem,env(safe-area-inset-bottom,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <li key={tab.to}>
              <Link
                to={tab.to}
                aria-current={tab.active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-focus-ring',
                  tab.active
                    ? "text-primary-text after:absolute after:top-0 after:inset-x-3 after:border-t-2 after:border-primary after:content-['']"
                    : 'text-text-muted hover:text-text',
                )}
              >
                <Icon
                  className={cn('h-5 w-5', tab.active && 'text-primary-text')}
                  aria-hidden="true"
                />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const compactMobile = useCompactMobileHeader()

  if (compactMobile) {
    const isDark = resolvedTheme === 'dark'
    const nextTheme: ThemePreference = isDark ? 'light' : 'dark'
    const label = isDark ? 'Light theme' : 'Dark theme'
    const Icon = isDark ? Sun : Moon

    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setTheme(nextTheme)}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    )
  }

  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light theme', icon: Sun },
    { value: 'dark', label: 'Dark theme', icon: Moon },
    { value: 'system', label: 'System theme', icon: Monitor },
  ]

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex shrink-0 items-center rounded-[var(--radius-control)] border border-border bg-surface-subtle p-0.5"
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = theme === value
        return (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={active}
            onClick={() => setTheme(value)}
            className={cn(
              'inline-flex size-9 items-center justify-center rounded-[6px] transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
              active
                ? 'bg-surface text-text shadow-[var(--shadow-sm)]'
                : 'text-text-muted hover:text-text',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

function SidebarFooter({ onAfterSignOut }: { onAfterSignOut?: () => void }) {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] space-y-2">
      {session ? (
        <button
          type="button"
          onClick={() =>
            void signOut().then(() => {
              onAfterSignOut?.()
              navigate('/login', { replace: true })
            })
          }
          className="flex min-h-11 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 text-sm text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring lg:min-h-9 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      ) : null}
      <div className="flex items-center gap-2 px-3 text-xs text-text-muted">
        <Link to="/privacy" className="py-1 hover:text-text hover:underline">
          Privacy
        </Link>
        <span aria-hidden="true">&middot;</span>
        <Link to="/terms" className="py-1 hover:text-text hover:underline">
          Terms
        </Link>
      </div>
    </div>
  )
}

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { session, accountState } = useAuth()
  const { isOnline, updateAvailable, applyUpdate } = usePwa()
  const queryClient = useContext(QueryClientContext)
  const isAdmin = Boolean(accountState?.is_admin)
  const showNotificationBadge = Boolean(
    queryClient && isSupabaseConfigured && session && accountState?.membership_status === 'active',
  )

  return (
    <div className="min-h-dvh bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <div className="flex min-h-dvh">
        {/* Desktop fixed 240px sidebar */}
        <aside
          aria-label="Sidebar"
          className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex"
        >
          <div className="flex h-16 items-center border-b border-border px-4">
            <Link
              to="/"
              className="rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <BrandMark />
            </Link>
          </div>
          <SidebarNav isAdmin={isAdmin} showNotificationBadge={showNotificationBadge} />
          <SidebarFooter />
        </aside>

        {/* Main workspace column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-border bg-surface/95 backdrop-blur-sm px-3.5 pt-[env(safe-area-inset-top,0px)] sm:h-16 sm:px-5 lg:px-8">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {/* Mobile / tablet drawer trigger (44x44 touch target) */}
              <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <DialogPrimitive.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Open navigation menu"
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface text-text hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring lg:hidden cursor-pointer"
                  >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </button>
                </DialogPrimitive.Trigger>
                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
                  <DialogPrimitive.Content
                    aria-describedby={undefined}
                    className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface pt-[env(safe-area-inset-top,0px)] shadow-[var(--shadow-md)] overscroll-contain focus:outline-none lg:hidden"
                  >
                    <DialogPrimitive.Title className="sr-only">
                      Navigation menu
                    </DialogPrimitive.Title>
                    <div className="flex h-16 items-center justify-between border-b border-border px-4">
                      <BrandMark />
                      <DialogPrimitive.Close
                        aria-label="Close navigation menu"
                        className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                      </DialogPrimitive.Close>
                    </div>
                    <SidebarNav
                      isAdmin={isAdmin}
                      showNotificationBadge={showNotificationBadge}
                      onNavigate={() => setMobileMenuOpen(false)}
                    />
                    <SidebarFooter onAfterSignOut={() => setMobileMenuOpen(false)} />
                  </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
              </DialogPrimitive.Root>

              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-text sm:text-lg">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="hidden truncate text-xs text-text-muted sm:block">{subtitle}</p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {showNotificationBadge ? (
                <HeaderNotificationBell enabled={showNotificationBadge} />
              ) : null}
              <ThemeToggle />
            </div>
          </header>

          {!isOnline ? (
            <div
              role="status"
              className="flex items-center gap-2 border-b border-border bg-warning-subtle px-4 py-2.5 text-xs text-warning lg:px-8"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                You&apos;re offline. Viewing cached shell — logging prayers, updating settings, and
                syncing friends require an internet connection.
              </span>
            </div>
          ) : null}

          {updateAvailable ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary-subtle px-4 py-2.5 text-xs text-primary-text lg:px-8"
            >
              <span>A newer version of Namaz Together is ready.</span>
              <Button type="button" size="sm" onClick={applyUpdate}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Update available
              </Button>
            </div>
          ) : null}

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1280px] flex-1 scroll-mt-16 px-3.5 py-4 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] focus:outline-none sm:px-5 sm:py-6 lg:px-8 lg:py-7 lg:pb-8"
          >
            {children}
          </main>
        </div>
      </div>

      <MobileBottomNav />
    </div>
  )
}
