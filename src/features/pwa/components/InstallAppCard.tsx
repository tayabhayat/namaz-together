import { CheckCircle2, Download, Share, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { usePwa } from '@/features/pwa/pwa-context'

export function InstallAppCard({ compact = false }: { compact?: boolean }) {
  const { isStandalone, isIos, canPromptInstall, promptInstall } = usePwa()
  const [installing, setInstalling] = useState(false)

  async function handleInstall() {
    setInstalling(true)
    try {
      const outcome = await promptInstall()
      if (outcome === 'accepted') {
        toast.success('Namaz Together installed')
      }
    } finally {
      setInstalling(false)
    }
  }

  if (isStandalone) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary-text" aria-hidden="true" />
            <CardTitle>App installed</CardTitle>
          </div>
          <CardDescription className="text-xs">
            You&apos;re using Namaz Together in standalone app mode.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-text-muted" aria-hidden="true" />
          <CardTitle>{compact ? 'Install Namaz Together' : 'Install as an app'}</CardTitle>
        </div>
        <CardDescription className="text-xs">
          Open Namaz Together from your Home Screen with full-screen navigation and supported
          prayer notifications.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-text-muted">
        {canPromptInstall ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void handleInstall()} disabled={installing}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {installing ? 'Opening installer…' : 'Install App'}
            </Button>
          </div>
        ) : isIos ? (
          <div className="space-y-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5 text-xs leading-relaxed">
            <p className="font-medium text-text">Add to Home Screen on iPhone or iPad</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Open this page in <strong>Safari</strong>.
              </li>
              <li>
                Tap the{' '}
                <span className="inline-flex items-center gap-1 font-medium text-text">
                  <Share className="h-3.5 w-3.5" aria-hidden="true" /> Share
                </span>{' '}
                button.
              </li>
              <li>
                Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </li>
            </ol>
            <p className="pt-1 text-text-muted">
              On iOS and iPadOS, background Web Push notifications only work after adding the app
              to your Home Screen.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5 text-xs leading-relaxed">
            <p className="font-medium text-text">Browser install availability</p>
            <p>
              In Chrome or Edge on Android and desktop, use the browser address bar install icon or
              menu (<strong>Install app</strong> / <strong>Add to Home screen</strong>) when
              available. You can keep using Namaz Together normally in the browser without
              installing.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

