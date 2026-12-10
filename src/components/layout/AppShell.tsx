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
  Home,
  Layers,
  Lock,
  LogOut,
  MailCheck,
  Menu,
  Monitor,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react'
import { useContext, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useTheme, type ThemePreference } from '@/app/theme-context'
import { resendVerificationEmail } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { listMyNotifications } from '@/features/notifications/api'
import { cn } from '@/lib/cn'
import { toSafeErrorMessage } from '@/lib/errors'
import { isSupabaseConfigured } from '@/lib/supabase'

interface NavItem {
  to: string
  label: string
  icon: typeof Home
  exact?: boolean
  badgeCount?: number
}

interface NavGroup {
  label: string
  items: NavItem[]
}

function UnreadNotificationsBadge({ enabled }: { enabled: boolean }) {
  const notificationsQuery = useQuery({
    queryKey: ['my-notifications'],
    queryFn: listMyNotifications,
    enabled,
    staleTime: 60_000,
  })
  const unreadCount = (notificationsQuery.data ?? []).filter((n) => !n.read_at).length
  if (unreadCount <= 0) return null
  return (
    <span
      aria-label={`${unreadCount} unread`}
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums"
    >
      {unreadCount > 9 ? '9+' : unreadCount}
    </span>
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
      label: 'Personal',
      items: [
        { to: '/', label: 'Dashboard', icon: Home, exact: true },
        { to: '/calendar', label: 'History', icon: CalendarDays },
        { to: '/analytics', label: 'Analytics', icon: BarChart3 },
        { to: '/prayer-times', label: 'Prayer Times', icon: Clock },
        { to: '/qaza', label: 'Private Qaza', icon: BookOpen },
      ],
    },
    {
      label: 'Community',
      items: [
        { to: '/community', label: 'Directory', icon: Users },
        { to: '/circles', label: 'Prayer Circles', icon: CircleDot },
        { to: '/challenges', label: 'Challenges', icon: Flag },
        { to: '/notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      label: 'Account',
      items: [
        { to: '/settings', label: 'Profile & Settings', icon: Settings, exact: true },
        { to: '/settings/privacy', label: 'Privacy & Sharing', icon: Lock },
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
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4"
    >
      {groups.map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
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
                    'flex min-h-10 items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring',
                    isActive
                      ? 'bg-primary-subtle text-primary-text'
                      : 'text-text-muted hover:bg-surface-subtle hover:text-text',
                  )
                }
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.to === '/notifications' && showNotificationBadge ? (
                  <UnreadNotificationsBadge enabled={showNotificationBadge} />
                ) : null}
              </NavLink>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light theme', icon: Sun },
    { value: 'dark', label: 'Dark theme', icon: Moon },
    { value: 'system', label: 'System theme', icon: Monitor },
  ]

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-surface-subtle p-0.5"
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
              'inline-flex h-9 w-9 items-center justify-center rounded-[6px] transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
              active
                ? 'bg-surface text-primary-text shadow-[var(--shadow-sm)]'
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

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <span className="block truncate text-sm font-semibold tracking-tight text-text">
          Namaz Together
        </span>
        <span className="block truncate text-xs text-text-muted">Private &amp; consent-first</span>
      </div>
    </div>
  )
}

function SidebarFooter({ onAfterSignOut }: { onAfterSignOut?: () => void }) {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="border-t border-border p-4 space-y-2.5">
      {session ? (
        <button
          type="button"
          onClick={() =>
            void signOut().then(() => {
              onAfterSignOut?.()
              navigate('/login', { replace: true })
            })
          }
          className="flex min-h-10 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      ) : null}
      <div className="flex items-center gap-2 px-1 text-xs text-text-muted">
        <Link to="/privacy" className="hover:text-text hover:underline">
          Privacy
        </Link>
        <span aria-hidden="true">&middot;</span>
        <Link to="/terms" className="hover:text-text hover:underline">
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
  const [verificationDismissed, setVerificationDismissed] = useState(false)
  const [resendingVerification, setResendingVerification] = useState(false)
  const { session, user, accountState } = useAuth()
  const queryClient = useContext(QueryClientContext)
  const isAdmin = Boolean(accountState?.is_admin)
  const showVerificationReminder = Boolean(
    isSupabaseConfigured &&
      session &&
      accountState &&
      !accountState.email_confirmed &&
      !verificationDismissed,
  )
  const showNotificationBadge = Boolean(
    queryClient && isSupabaseConfigured && session && accountState?.membership_status === 'active',
  )

  async function handleResendVerification() {
    if (!user?.email) return
    setResendingVerification(true)
    try {
      await resendVerificationEmail(user.email)
      toast.success('Verification link sent to your email')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setResendingVerification(false)
    }
  }

  return (
    <div className="min-h-dvh bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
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
            <BrandMark />
          </div>
          <SidebarNav isAdmin={isAdmin} showNotificationBadge={showNotificationBadge} />
          <SidebarFooter />
        </aside>

        {/* Main workspace column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {/* Mobile / tablet drawer trigger */}
              <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <DialogPrimitive.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Open navigation menu"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface text-text hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring lg:hidden cursor-pointer"
                  >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </button>
                </DialogPrimitive.Trigger>
                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/45 lg:hidden" />
                  <DialogPrimitive.Content
                    aria-describedby={undefined}
                    className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-[var(--shadow-md)] focus:outline-none lg:hidden"
                  >
                    <DialogPrimitive.Title className="sr-only">
                      Navigation menu
                    </DialogPrimitive.Title>
                    <div className="flex h-16 items-center justify-between border-b border-border px-4">
                      <BrandMark />
                      <DialogPrimitive.Close
                        aria-label="Close navigation menu"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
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
                <h1 className="truncate text-lg font-semibold tracking-tight text-text sm:text-xl">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="hidden truncate text-xs text-text-muted sm:block">{subtitle}</p>
                ) : null}
              </div>
            </div>

            <ThemeToggle />
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1440px] flex-1 scroll-mt-16 px-4 py-6 focus:outline-none lg:px-6"
          >
            {showVerificationReminder ? (
              <div
                role="status"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 text-xs shadow-[var(--shadow-sm)]"
              >
                <div className="flex min-w-0 items-center gap-2.5 text-text">
                  <MailCheck className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                  <span>
                    Confirm your email (<strong className="font-medium">{user?.email}</strong>) to
                    enable community directory, sharing, circles, and account export.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={resendingVerification}
                    onClick={() => void handleResendVerification()}
                    className="rounded-[var(--radius-control)] border border-border bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer disabled:opacity-50"
                  >
                    {resendingVerification ? 'Sending…' : 'Resend link'}
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss email verification reminder"
                    onClick={() => setVerificationDismissed(true)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
