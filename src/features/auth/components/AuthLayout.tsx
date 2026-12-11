import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTheme, type ThemePreference } from '@/app/theme-context'
import { BrandMark } from '@/components/brand/BrandMark'
import { cn } from '@/lib/cn'

function AuthThemeToggle() {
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
      className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-surface p-0.5"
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
              'inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer',
              active
                ? 'bg-surface-subtle text-text'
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

export function AuthLayout({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-focus-ring"
        >
          <BrandMark />
        </Link>

        <AuthThemeToggle />
      </header>

      <main
        id="auth-main"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 pt-4 pb-12 focus:outline-none sm:px-6"
      >
        <div className={cn('w-full', wide ? 'max-w-2xl' : 'max-w-[416px]')}>
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-text">{title}</h1>
            {subtitle ? <p className="text-sm leading-relaxed text-text-muted">{subtitle}</p> : null}
          </div>
          {children}
          <footer className="mt-6 flex items-center justify-between text-xs text-text-muted">
            <span>Free for friends and family</span>
            <div className="flex items-center gap-3">
              <Link to="/privacy" className="hover:text-text hover:underline">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-text hover:underline">
                Terms of Use
              </Link>
            </div>
          </footer>
        </div>
      </main>
    </div>
  )
}
