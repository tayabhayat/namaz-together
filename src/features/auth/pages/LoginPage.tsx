import { useQuery } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  getRegistrationMode,
  registerAndActivateAccount,
  signInWithEmail,
  signInWithGoogle,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { loginSchema } from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'
import { sanitizeRedirectPath } from '@/lib/safe-redirect'
import { isSupabaseConfigured } from '@/lib/supabase'

const IS_GOOGLE_OAUTH_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_OAUTH === 'true'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { refreshAccountState } = useAuth()

  const modeQuery = useQuery({
    queryKey: ['registration-mode'],
    queryFn: getRegistrationMode,
    enabled: isSupabaseConfigured,
    staleTime: 60_000,
  })
  const registrationMode = modeQuery.data ?? 'open'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isOAuthLoading, setIsOAuthLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors
      setFieldErrors({ email: flat.email?.[0], password: flat.password?.[0] })
      return
    }
    setFieldErrors({})
    setIsSubmitting(true)

    try {
      await signInWithEmail(parsed.data.email, parsed.data.password)
      let state = await refreshAccountState()
      const next = sanitizeRedirectPath(searchParams.get('next'), '/')

      // If open registration user has confirmed account metadata waiting for first activation, activate cleanly
      if (
        state &&
        state.membership_status !== 'active' &&
        state.membership_status !== 'suspended' &&
        state.membership_status !== 'pending_deletion' &&
        (state.registration_mode === 'open' || state.membership_status === 'pending_onboarding')
      ) {
        try {
          await registerAndActivateAccount()
          state = await refreshAccountState()
        } catch {
          // Fall through to standard route decision below
        }
      }

      if (!state) {
        navigate('/auth/callback', { replace: true })
      } else if (state.membership_status === 'suspended') {
        navigate('/suspended', { replace: true })
      } else if (state.membership_status === 'pending_deletion') {
        navigate('/unauthorized', { replace: true })
      } else if (state.membership_status === 'active') {
        navigate(next, { replace: true })
      } else if (!state.email_confirmed) {
        navigate('/verify-email', { replace: true })
      } else if (!state.membership_status) {
        navigate(state.registration_mode === 'invite_only' ? '/invite' : '/onboarding', {
          replace: true,
        })
      } else if (state.membership_status === 'pending_onboarding') {
        navigate('/onboarding', { replace: true })
      } else {
        navigate(next, { replace: true })
      }
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleLogin() {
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
      title="Sign in to Namaz Together"
      subtitle="Private, consent-first prayer tracking for friends and family"
    >
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 pt-6">
            {formError ? (
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-text"
              >
                {formError}
              </div>
            ) : null}

            <FormField id="login-email" label="Email address" error={fieldErrors.email} required>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              />
            </FormField>

            <FormField id="login-password" label="Password" error={fieldErrors.password} required>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-11"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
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

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                Forgot your password?
              </Link>
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Sign in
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
                  onClick={handleGoogleLogin}
                  isLoading={isOAuthLoading}
                >
                  Continue with Google
                </Button>
              </>
            ) : null}

            <div className="border-t border-border pt-4">
              <Button asChild variant="outline" className="w-full">
                <Link to={registrationMode === 'invite_only' ? '/invite' : '/register'}>
                  Create an account
                </Link>
              </Button>
            </div>
          </CardContent>
        </form>

        <CardFooter className="flex-col gap-1.5 text-center text-xs text-text-muted">
          {registrationMode === 'invite_only' ? (
            <span>
              Registration is currently invite-only.{' '}
              <Link
                to="/invite"
                className="font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                Redeem an invitation code
              </Link>
            </span>
          ) : (
            <span>
              Have an invitation link?{' '}
              <Link
                to="/invite"
                className="font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                Redeem invite
              </Link>
            </span>
          )}
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
