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
  signUpWithEmail,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { clearPendingInvite, getPendingInvite } from '@/features/auth/invite-storage'
import { APPROVED_DEFAULTS, registerSchema } from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'
import { isSupabaseConfigured } from '@/lib/supabase'

interface RegisterFieldErrors {
  fullName?: string
  email?: string
  password?: string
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
  const [acceptTerms, setAcceptTerms] = useState(false)

  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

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
      acceptTerms,
    })

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors
      setFieldErrors({
        fullName: flat.fullName?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
        acceptTerms: flat.acceptTerms?.[0],
      })
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const defaults = {
        fullName: parsed.data.fullName,
        city: APPROVED_DEFAULTS.city,
        cityLat: APPROVED_DEFAULTS.cityLat,
        cityLng: APPROVED_DEFAULTS.cityLng,
        timezone: APPROVED_DEFAULTS.timezone,
        calculationMethod: APPROVED_DEFAULTS.calculationMethod,
        madhab: APPROVED_DEFAULTS.madhab,
        acceptedTerms: true,
      }

      const result = await signUpWithEmail(parsed.data.email, parsed.data.password, defaults)

      if (!result.session) {
        setFormError(
          'Unable to sign in automatically after registration. Check Supabase email confirmation settings or try signing in.',
        )
        return
      }

      if (pendingInvite) {
        await redeemRegistrationInvite(pendingInvite)
        clearPendingInvite()
      }

      await registerAndActivateAccount(defaults)
      await refreshAccountState()
      toast.success('Welcome to Namaz Together', {
        description: 'Your personal dashboard is ready. All sharing starts off by default.',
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
      title="Create your account"
      subtitle="Free, private daily prayer tracking — sharing is always off by default"
    >
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 pt-6">
            {registrationMode === 'invite_only' ? (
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
              hint="A unique username is generated automatically and can be changed anytime in Settings."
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
              hint="Use at least 8 characters. Keep it safe — automated email password recovery is not enabled in this release."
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

            <p className="text-xs text-text-muted">
              Default prayer timings start on Lahore, Pakistan (Asia/Karachi, Karachi method, Hanafi
              Asr) and can be changed anytime in Settings.
            </p>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Create account
            </Button>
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
