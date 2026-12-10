import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { signInWithEmail, signInWithGoogle } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { loginSchema } from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'
import { sanitizeRedirectPath } from '@/lib/safe-redirect'

const IS_GOOGLE_OAUTH_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_OAUTH === 'true'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { refreshAccountState } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
      const state = await refreshAccountState()
      const next = sanitizeRedirectPath(searchParams.get('next'), '/')

      if (!state) {
        navigate('/auth/callback', { replace: true })
      } else if (!state.email_confirmed) {
        navigate('/verify-email', { replace: true })
      } else if (!state.membership_status) {
        navigate('/invite', { replace: true })
      } else if (state.membership_status === 'pending_onboarding') {
        navigate('/onboarding', { replace: true })
      } else if (state.membership_status === 'suspended') {
        navigate('/suspended', { replace: true })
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
      subtitle="Private, invite-only prayer tracking for friends and family"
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
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              />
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
          </CardContent>
        </form>

        <CardFooter className="justify-center text-sm text-text-muted">
          <span>
            Have an invitation?{' '}
            <Link
              to="/invite"
              className="font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Redeem invite
            </Link>
          </span>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}

