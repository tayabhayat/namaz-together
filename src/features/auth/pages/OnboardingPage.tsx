import { Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { completeOnboarding } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import {
  APPROVED_DEFAULTS,
  CALCULATION_METHODS,
  MADHABS,
  onboardingSchema,
} from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'

const COMMON_TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Kolkata',
  'Europe/London',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Toronto',
  'Australia/Sydney',
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const { refreshAccountState, signOut } = useAuth()

  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [city, setCity] = useState<string>(APPROVED_DEFAULTS.city)
  const [timezone, setTimezone] = useState<string>(APPROVED_DEFAULTS.timezone)
  const [calculationMethod, setCalculationMethod] = useState<
    (typeof CALCULATION_METHODS)[number]
  >(APPROVED_DEFAULTS.calculationMethod)
  const [madhab, setMadhab] = useState<(typeof MADHABS)[number]>(APPROVED_DEFAULTS.madhab)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    const parsed = onboardingSchema.safeParse({
      username,
      displayName,
      city,
      cityLat: city === APPROVED_DEFAULTS.city ? APPROVED_DEFAULTS.cityLat : null,
      cityLng: city === APPROVED_DEFAULTS.city ? APPROVED_DEFAULTS.cityLng : null,
      timezone,
      calculationMethod,
      madhab,
    })

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors
      setFieldErrors({
        username: flat.username?.[0],
        displayName: flat.displayName?.[0],
        city: flat.city?.[0],
        timezone: flat.timezone?.[0],
      })
      return
    }
    setFieldErrors({})
    setIsSubmitting(true)

    try {
      await completeOnboarding(parsed.data)
      await refreshAccountState()
      toast.success('Profile created', {
        description: 'All community sharing options start disabled by default.',
      })
      navigate('/', { replace: true })
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Set up your account"
      subtitle="Choose your username and prayer defaults — you can change these anytime in Settings"
      wide
    >
      <Card>
        <CardHeader>
          <CardTitle>Member profile &amp; prayer defaults</CardTitle>
          <CardDescription>
            Defaults are pre-filled for Lahore, Pakistan (Karachi method, Hanafi Asr).
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-text"
              >
                {formError}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="onboard-username"
                label="Username"
                hint="3–30 lowercase letters, numbers, or underscores."
                error={fieldErrors.username}
                required
              >
                <Input
                  id="onboard-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. ahmad_lahore"
                  autoComplete="username"
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={
                    fieldErrors.username ? 'onboard-username-error' : 'onboard-username-hint'
                  }
                />
              </FormField>

              <FormField
                id="onboard-display-name"
                label="Display name"
                hint="Shown to authorized members if you opt in."
                error={fieldErrors.displayName}
                required
              >
                <Input
                  id="onboard-display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Ahmad Khan"
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.displayName)}
                  aria-describedby={
                    fieldErrors.displayName
                      ? 'onboard-display-name-error'
                      : 'onboard-display-name-hint'
                  }
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="onboard-city"
                label="City (for prayer time estimates)"
                hint="City-level only; precise GPS is never collected."
                error={fieldErrors.city}
                required
              >
                <Input
                  id="onboard-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.city)}
                />
              </FormField>

              <FormField id="onboard-timezone" label="Timezone (IANA)" error={fieldErrors.timezone} required>
                <select
                  id="onboard-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="onboard-method" label="Calculation method">
                <select
                  id="onboard-method"
                  value={calculationMethod}
                  onChange={(e) =>
                    setCalculationMethod(e.target.value as (typeof CALCULATION_METHODS)[number])
                  }
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  {CALCULATION_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="onboard-madhab" label="Asr calculation (Madhab)">
                <select
                  id="onboard-madhab"
                  value={madhab}
                  onChange={(e) => setMadhab(e.target.value as (typeof MADHABS)[number])}
                  className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  {MADHABS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="rounded-[var(--radius-control)] border border-border bg-surface-subtle p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium text-text">
                  <Lock className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  Privacy defaults
                </span>
                <Badge variant="completed">All sharing OFF</Badge>
              </div>
              <p className="text-xs text-text-muted">
                Your directory visibility and all five sharing categories (daily count, prayer
                indicators, weekly summary, monthly summary, current streak) start disabled. Missed
                prayers, excused status, Qaza records, and exact location are never shared.
              </p>
            </div>
          </CardContent>

          <CardFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut().then(() => navigate('/login', { replace: true }))}
            >
              Sign out
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Complete setup
            </Button>
          </CardFooter>
        </form>
      </Card>
    </AuthLayout>
  )
}

