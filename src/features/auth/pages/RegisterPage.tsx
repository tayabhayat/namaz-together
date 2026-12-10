import { useQuery } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  getRegistrationMode,
  redeemRegistrationInvite,
  registerAndActivateAccount,
  signInWithGoogle,
  signUpWithEmail,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { clearPendingInvite, getPendingInvite } from '@/features/auth/invite-storage'
import { APPROVED_DEFAULTS, registerSchema } from '@/features/auth/schemas'
import { CITY_PRESETS } from '@/features/prayer-times/domain/prayer-times'
import { toSafeErrorMessage } from '@/lib/errors'
import { isSupabaseConfigured } from '@/lib/supabase'

const IS_GOOGLE_OAUTH_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_OAUTH === 'true'
const CUSTOM_CITY_VALUE = '__custom__'

const COMMON_TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Kolkata',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Toronto',
  'Australia/Sydney',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
] as const

interface RegisterFieldErrors {
  fullName?: string
  email?: string
  password?: string
  city?: string
  timezone?: string
  acceptTerms?: string
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { refreshAccountState } = useAuth()
  const pendingInvite = getPendingInvite()

  const modeQuery = useQuery({
    queryKey: ['registration-mode'],
    queryFn: getRegistrationMode,
    enabled: isSupabaseConfigured,
    staleTime: 60_000,
  })
  const registrationMode = modeQuery.data ?? 'open'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [selectedPreset, setSelectedPreset] = useState<string>(APPROVED_DEFAULTS.city)
  const [customCity, setCustomCity] = useState('')
  const [timezone, setTimezone] = useState<string>(APPROVED_DEFAULTS.timezone)
  const [cityLat, setCityLat] = useState<number | null>(APPROVED_DEFAULTS.cityLat)
  const [cityLng, setCityLng] = useState<number | null>(APPROVED_DEFAULTS.cityLng)
  const [calculationMethod, setCalculationMethod] = useState<
    (typeof CITY_PRESETS)[number]['defaultMethod']
  >(APPROVED_DEFAULTS.calculationMethod)
  const [madhab, setMadhab] = useState<(typeof CITY_PRESETS)[number]['defaultMadhab']>(
    APPROVED_DEFAULTS.madhab,
  )
  const [acceptTerms, setAcceptTerms] = useState(false)

  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isOAuthLoading, setIsOAuthLoading] = useState(false)

  function handleCityPresetChange(value: string) {
    setSelectedPreset(value)
    if (value === CUSTOM_CITY_VALUE) {
      setCityLat(null)
      setCityLng(null)
      return
    }
    const preset = CITY_PRESETS.find((c) => c.label === value)
    if (preset) {
      setTimezone(preset.timezone)
      setCityLat(preset.lat)
      setCityLng(preset.lng)
      setCalculationMethod(preset.defaultMethod)
      setMadhab(preset.defaultMadhab)
    }
  }

  const effectiveCity = selectedPreset === CUSTOM_CITY_VALUE ? customCity.trim() : selectedPreset

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    if (registrationMode === 'invite_only' && !pendingInvite) {
      setFormError('Registration is currently invite-only. Please enter your invitation code first.')
      return
    }

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      city: effectiveCity,
      cityLat,
      cityLng,
      timezone,
      calculationMethod,
      madhab,
      acceptTerms,
    })

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors
      setFieldErrors({
        fullName: flat.fullName?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
        city: flat.city?.[0],
        timezone: flat.timezone?.[0],
        acceptTerms: flat.acceptTerms?.[0],
      })
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const metadata = {
        fullName: parsed.data.fullName,
        city: parsed.data.city,
        cityLat: parsed.data.cityLat,
        cityLng: parsed.data.cityLng,
        timezone: parsed.data.timezone,
        calculationMethod: parsed.data.calculationMethod,
        madhab: parsed.data.madhab,
        acceptedTerms: true,
      }

      const result = await signUpWithEmail(parsed.data.email, parsed.data.password, metadata)

      if (result.session) {
        // Immediate session issued: redeem pending invite if invite-only, then activate atomically
        if (pendingInvite) {
          await redeemRegistrationInvite(pendingInvite)
          clearPendingInvite()
        }
        await registerAndActivateAccount(metadata)
        await refreshAccountState()
        toast.success('Welcome to Namaz Together', {
          description: 'Your personal dashboard is ready. All sharing starts off by default.',
        })
        navigate('/', { replace: true })
      } else {
        // Email confirmation link sent (no manual OTP or extra onboarding step required)
        navigate(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`, { replace: true })
      }
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleRegister() {
    setFormError(null)
    setIsOAuthLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      setIsOAuthLoading(false)
      const msg = toSafeErrorMessage(err, 'Unable to start Google sign-in.')
      setFormError(msg)
      toast.error(msg)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free, private daily prayer tracking — sharing is always off by default"
    >
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 pt-6">
            {registrationMode === 'invite_only' || pendingInvite ? (
              <div className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
                <span className="text-text-muted">Invitation status</span>
                {pendingInvite ? (
                  <Badge variant="completed">Invitation code ready</Badge>
                ) : (
                  <Link to="/invite" className="font-medium text-primary-text hover:underline">
                    Enter invite code first
                  </Link>
                )}
              </div>
            ) : null}

            {formError ? (
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-text"
              >
                {formError}
              </div>
            ) : null}

            <FormField
              id="register-full-name"
              label="Full name"
              hint="We will automatically generate a unique username you can change anytime in Settings."
              error={fieldErrors.fullName}
              required
            >
              <Input
                id="register-full-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ayesha Siddiqui"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={
                  fieldErrors.fullName ? 'register-full-name-error' : 'register-full-name-hint'
                }
              />
            </FormField>

            <FormField id="register-email" label="Email address" error={fieldErrors.email} required>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
              />
            </FormField>

            <FormField
              id="register-password"
              label="Password"
              hint="Use at least 8 characters."
              error={fieldErrors.password}
              required
            >
              <div className="relative">
                <Input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-11"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? 'register-password-error' : 'register-password-hint'
                  }
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-1 my-auto inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-focus-ring cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <FormField
              id="register-city"
              label="City"
              hint={`Timezone: ${timezone} · ${calculationMethod} (${madhab} Asr) — editable anytime in Prayer Times.`}
              error={fieldErrors.city}
              required
            >
              <select
                id="register-city"
                value={selectedPreset}
                onChange={(e) => handleCityPresetChange(e.target.value)}
                aria-invalid={Boolean(fieldErrors.city)}
                className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                {CITY_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.label}>
                    {preset.label}
                  </option>
                ))}
                <option value={CUSTOM_CITY_VALUE}>Other city…</option>
              </select>
            </FormField>

            {selectedPreset === CUSTOM_CITY_VALUE ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  id="register-custom-city"
                  label="City name"
                  error={fieldErrors.city}
                  required
                >
                  <Input
                    id="register-custom-city"
                    type="text"
                    placeholder="e.g. Multan, Pakistan"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                  />
                </FormField>
                <FormField
                  id="register-custom-tz"
                  label="Timezone"
                  error={fieldErrors.timezone}
                  required
                >
                  <select
                    id="register-custom-tz"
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
            ) : null}

            <div className="space-y-1.5 pt-1">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-text">
                <input
                  id="register-accept-terms"
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  aria-invalid={Boolean(fieldErrors.acceptTerms)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
                />
                <span className="leading-relaxed text-text-muted">
                  I agree to the{' '}
                  <Link
                    to="/terms"
                    className="font-medium text-primary-text hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Terms of Use
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/privacy"
                    className="font-medium text-primary-text hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {fieldErrors.acceptTerms ? (
                <p role="alert" className="text-xs text-danger-text">
                  {fieldErrors.acceptTerms}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Create account
            </Button>

            {IS_GOOGLE_OAUTH_ENABLED ? (
              <>
                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-surface px-2 text-text-muted">or</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleGoogleRegister}
                  isLoading={isOAuthLoading}
                >
                  Continue with Google
                </Button>
              </>
            ) : null}
          </CardContent>
        </form>

        <CardFooter className="justify-center text-sm text-text-muted">
          <span>
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Sign in
            </Link>
          </span>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
