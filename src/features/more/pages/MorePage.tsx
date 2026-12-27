import {
  Bell,
  BookOpen,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  HelpCircle,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useTheme, type ThemePreference } from '@/app/theme-context'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { usePwa } from '@/features/pwa/pwa-context'
import { cn } from '@/lib/cn'

interface MoreLinkItem {
  to: string
  label: string
  description: string
  icon: typeof Clock
}

function MoreSection({ title, items }: { title: string; items: MoreLinkItem[] }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="px-1 text-xs font-medium tracking-wide text-text-muted">{title}</h2>
      <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-subtle text-text-muted">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text">{item.label}</p>
                    <p className="truncate text-xs text-text-muted">{item.description}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function MorePage() {
  const { accountState, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const { isStandalone } = usePwa()
  const navigate = useNavigate()
  const isAdmin = Boolean(accountState?.is_admin)

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ]

  const worshipTools: MoreLinkItem[] = [
    {
      to: '/prayer-times',
      label: 'Prayer Times',
      description: 'Daily schedule for your selected city and calculation method',
      icon: Clock,
    },
    {
      to: '/qaza',
      label: 'Private Qaza',
      description: 'Personal make-up prayer log, strictly private to you',
      icon: BookOpen,
    },
    {
      to: '/challenges',
      label: 'Challenges',
      description: 'Voluntary date-range consistency milestones',
      icon: Flag,
    },
  ]

  const accountItems: MoreLinkItem[] = [
    {
      to: '/settings',
      label: 'Profile & Settings',
      description: 'Name, username, city, calculation method, password, and export',
      icon: Settings,
    },
    {
      to: '/settings/privacy',
      label: 'Privacy & Sharing',
      description: 'Control directory visibility and what friends can see',
      icon: Lock,
    },
    {
      to: '/notifications',
      label: 'Notification Preferences',
      description: 'Prayer reminders, offsets, quiet hours, and devices',
      icon: Bell,
    },
    {
      to: '/help',
      label: isStandalone ? 'Help & App Info' : 'Install App & Help',
      description: isStandalone
        ? 'Installation guide, prayer rules, and privacy basics'
        : 'Add Namaz Together to your Home Screen',
      icon: isStandalone ? HelpCircle : Smartphone,
    },
  ]

  const legalItems: MoreLinkItem[] = [
    {
      to: '/privacy',
      label: 'Privacy Policy',
      description: 'How your account, prayer records, and push devices are protected',
      icon: ShieldCheck,
    },
    {
      to: '/terms',
      label: 'Terms of Use',
      description: 'Ground rules and best-effort service notes',
      icon: FileText,
    },
  ]

  return (
    <AppShell
      title="More"
      subtitle="Tools, preferences, installation help, and account controls."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <MoreSection title="Prayer tools" items={worshipTools} />
        <MoreSection title="Account & preferences" items={accountItems} />

        {/* Theme appearance selector */}
        <section aria-label="Appearance" className="space-y-2">
          <h2 className="px-1 text-xs font-medium tracking-wide text-text-muted">Appearance</h2>
          <div
            role="group"
            aria-label="Theme preference"
            className="grid grid-cols-3 gap-1.5 rounded-[var(--radius-card)] border border-border bg-surface p-1.5"
          >
            {themeOptions.map(({ value, label, icon: Icon }) => {
              const active = theme === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(value)}
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-text-muted hover:bg-surface-subtle hover:text-text',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </section>

        {isAdmin ? (
          <MoreSection
            title="Administration"
            items={[
              {
                to: '/admin',
                label: 'Admin Dashboard',
                description: 'Members, invites, announcements, reports, and rollout controls',
                icon: Shield,
              },
            ]}
          />
        ) : null}
        <MoreSection title="Legal" items={legalItems} />

        <div className="pt-1">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-center"
            onClick={() =>
              void signOut().then(() => {
                navigate('/login', { replace: true })
              })
            }
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </div>
    </AppShell>
  )
}
