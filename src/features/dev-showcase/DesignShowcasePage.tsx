import { CheckCircle2, CircleDashed, Clock, Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const SAMPLE_ROWS = [
  { prayer: 'Fajr', estimate: '05:18 AM', status: 'Prayed', badge: 'completed' as const },
  { prayer: 'Dhuhr', estimate: '12:04 PM', status: 'Prayed', badge: 'completed' as const },
  { prayer: 'Asr', estimate: '03:22 PM', status: 'Prayed', badge: 'completed' as const },
  { prayer: 'Maghrib', estimate: '05:01 PM', status: 'Unlogged', badge: 'neutral' as const },
  { prayer: 'Isha', estimate: '06:28 PM', status: 'Unlogged', badge: 'neutral' as const },
]

export default function DesignShowcasePage() {
  const [username, setUsername] = useState('')
  const [usernameError, setUsernameError] = useState<string | undefined>()
  const [shareDailyCount, setShareDailyCount] = useState(false)

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault()
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      setUsernameError('Use 3–30 lowercase letters, numbers, or underscores.')
      return
    }
    setUsernameError(undefined)
    toast.success('Validation passed', {
      description: `Username "@${username}" meets schema constraints.`,
    })
  }

  return (
    <AppShell
      title="UI Foundation Showcase (Dev Only)"
      subtitle="Excluded from production builds — visual verification of design tokens and primitives"
    >
      <div className="space-y-6">
        {/* Dev-only notice */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-text">
            <Lock className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
            <span>
              Development-only verification route. Uses synthetic fixtures; stripped from production
              bundle.
            </span>
          </div>
          <Badge variant="completed">WCAG 2.2 AA Tokens</Badge>
        </div>

        {/* Buttons & Badges */}
        <section aria-labelledby="section-controls" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle id="section-controls">Buttons &amp; Actions</CardTitle>
              <CardDescription>
                Consistent 44px touch targets, semantic colors, loading and disabled states.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                onClick={() =>
                  toast.success('Prayer status saved', {
                    description: 'Synthetic toast preview for confirmation feedback.',
                  })
                }
              >
                Primary Action
              </Button>
              <Button type="button" variant="secondary">
                Secondary
              </Button>
              <Button type="button" variant="outline">
                Outline
              </Button>
              <Button type="button" variant="ghost">
                Ghost
              </Button>
              <Button type="button" variant="danger">
                Destructive
              </Button>
              <Button type="button" isLoading>
                Saving
              </Button>
              <Button type="button" disabled>
                Disabled
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Progress &amp; Status Badges</CardTitle>
              <CardDescription>
                Status always paired with explicit text and icons, never color alone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={3} max={5} label="Daily Recorded Completion" valueText="3 of 5" />
              <div className="flex flex-wrap gap-2">
                <Badge variant="completed">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Prayed
                </Badge>
                <Badge variant="neutral">
                  <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                  Unlogged
                </Badge>
                <Badge variant="warning">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Reminder Due
                </Badge>
                <Badge variant="danger">Action Required</Badge>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Form & Dialog */}
        <section aria-labelledby="section-forms" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle id="section-forms">Form Controls &amp; Inline Validation</CardTitle>
              <CardDescription>
                Accessible labels, hints, ARIA errors, and opt-in privacy toggle.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleFormSubmit} noValidate>
              <CardContent className="space-y-4">
                <FormField
                  id="showcase-username"
                  label="Username"
                  hint="3–30 lowercase letters, numbers, or underscores."
                  error={usernameError}
                  required
                >
                  <Input
                    id="showcase-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. ahmad_lahore"
                    aria-invalid={Boolean(usernameError)}
                    aria-describedby={
                      usernameError ? 'showcase-username-error' : 'showcase-username-hint'
                    }
                  />
                </FormField>

                <div className="flex items-center justify-between gap-4 rounded-[var(--radius-control)] border border-border bg-surface-subtle p-3.5">
                  <div className="space-y-0.5">
                    <label
                      htmlFor="showcase-share-toggle"
                      className="text-sm font-medium text-text"
                    >
                      Share daily completed count
                    </label>
                    <p className="text-xs text-text-muted">
                      Off by default. Never exposes missed or excused status.
                    </p>
                  </div>
                  <Switch
                    id="showcase-share-toggle"
                    checked={shareDailyCount}
                    onCheckedChange={setShareDailyCount}
                  />
                </div>
              </CardContent>
              <CardFooter>
                <span className="text-xs text-text-muted">
                  Sharing preview: {shareDailyCount ? 'Enabled' : 'Private (Off)'}
                </span>
                <Button type="submit" size="sm">
                  Validate Form
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Modal Dialog &amp; Destructive Confirmation</CardTitle>
              <CardDescription>
                Keyboard focus-trapped dialog reserved for focused or destructive actions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-text-muted">
                Press Tab inside the dialog to verify focus trapping, or Escape to dismiss cleanly.
              </p>
              <Dialog>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline">
                    Open Confirmation Dialog
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Revoke community sharing?</DialogTitle>
                    <DialogDescription>
                      New requests from other members will immediately stop receiving your shared
                      summary. Previously viewed information cannot be recalled.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button type="button" variant="secondary">
                        Cancel
                      </Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => toast.info('Sharing revoked (demo)')}
                      >
                        Revoke Sharing
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </section>

        {/* Data Table */}
        <section aria-labelledby="section-table">
          <Card>
            <CardHeader>
              <CardTitle id="section-table">Structured Table (Synthetic Fixture)</CardTitle>
              <CardDescription>
                Tabular numerals, clean row separation, horizontal scroll safety on narrow screens.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Prayer</TableHead>
                    <TableHead>Estimated Time (Lahore)</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SAMPLE_ROWS.map((row) => (
                    <TableRow key={row.prayer}>
                      <TableCell className="font-medium">{row.prayer}</TableCell>
                      <TableCell className="tabular-nums text-text-muted">{row.estimate}</TableCell>
                      <TableCell>
                        <Badge variant={row.badge}>{row.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>

        {/* Loading, Empty & Error States */}
        <section aria-labelledby="section-states" className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle id="section-states">Loading Skeleton</CardTitle>
              <CardDescription>Honors prefers-reduced-motion.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>

          <EmptyState
            title="No prayer records yet"
            description="Unlogged prayers remain neutral and are never automatically marked missed."
            action={
              <Button
                type="button"
                size="sm"
                onClick={() => toast.info('Daily tracker unlocks in Phase 3')}
              >
                Learn more
              </Button>
            }
          />

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <CardTitle>Error State</CardTitle>
              <CardDescription>Safe, actionable retry feedback.</CardDescription>
            </CardHeader>
            <CardContent>
              <ErrorState
                title="Could not sync records"
                description="Your connection dropped. Retry safely without creating duplicates."
                onRetry={() => toast.success('Retry triggered (demo)')}
              />
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  )
}

