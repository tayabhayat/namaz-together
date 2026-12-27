import { HelpCircle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InstallAppCard } from '@/features/pwa/components/InstallAppCard'

export function InstallHelpPage() {
  return (
    <AppShell
      title="Install & Help"
      subtitle="How to install Namaz Together on your phone or computer and manage reminders."
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <InstallAppCard />

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-text-muted" aria-hidden="true" />
                <CardTitle>Installation steps by device</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Namaz Together works in any modern browser and can also be added to your Home
                Screen.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs leading-relaxed text-text-muted">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-text">Android (Chrome or Edge)</h3>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>Open Namaz Together in Chrome.</li>
                  <li>
                    Tap <strong>Install App</strong> above if shown, or open the browser{' '}
                    <strong>⋮</strong> menu and choose <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </li>
                </ol>
              </div>

              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-text">iPhone &amp; iPad (Safari)</h3>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>Open Namaz Together in Safari (iOS 16.4 or later for Web Push).</li>
                  <li>
                    Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then confirm.
                  </li>
                  <li>Open Namaz Together from your Home Screen to enable prayer notifications.</li>
                </ol>
              </div>

              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-text">Desktop (Chrome or Edge)</h3>
                <p>
                  Click the install icon in the right side of the address bar or use{' '}
                  <strong>Install App</strong> above.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-text-muted" aria-hidden="true" />
                <CardTitle>Prayer tracking &amp; privacy basics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-text-muted">
              <p>
                <strong>Unlogged prayers stay neutral:</strong> Leaving a prayer unlogged does not
                mark it missed.
              </p>
              <p>
                <strong>Excused prayers:</strong> Excluded from your eligible prayer denominator.
                Fully excused days do not break your streak, and excused status is never shared.
              </p>
              <p>
                <strong>Notifications:</strong> Background Web Push delivers best-effort reminders
                based on your selected city, timezone, and calculation method. Battery saver, Focus
                modes, or offline connections can delay delivery.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/notifications" className="font-medium text-primary-text hover:underline">
                  Notification settings
                </Link>
                <Link
                  to="/settings/privacy"
                  className="font-medium text-primary-text hover:underline"
                >
                  Privacy &amp; Sharing
                </Link>
                <Link to="/privacy" className="font-medium text-primary-text hover:underline">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="font-medium text-primary-text hover:underline">
                  Terms of Use
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}

