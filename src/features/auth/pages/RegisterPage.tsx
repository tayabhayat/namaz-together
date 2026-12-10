import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { signInWithGoogle, signUpWithEmail } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { getPendingInvite } from '@/features/auth/invite-storage'
import { registerSchema } from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'

const IS_GOOGLE_OAUTH_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_OAUTH === 'true'

export function RegisterPage() {
  const navigate = useNavigate()
  const hasPendingInvite = Boolean(getPendingInvite())

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string
    password?: string
    confirmPassword?: string
  }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isOAuthLoading, setIsOAuthLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    const parsed = registerSchema.safeParse({ email, password, confirmPassword })
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors
      setFieldErrors({
        email: flat.email?.[0],
        password: flat.password?.[0],
        confirmPassword: flat.confirmPassword?.[0],
      })
      return
    }
    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const result = await signUpWithEmail(parsed.data.email, parsed.data.password)
      if (result.session) {
        navigate('/auth/callback', { replace: true })
      } else {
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
      subtitle="Both email and Google accounts require an active invitation"
    >
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 pt-6">
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
              <span className="text-text-muted">Invitation status</span>
              {hasPendingInvite ? (
                <Badge variant="completed">Invitation code ready</Badge>
              ) : (
                <Link to="/invite" className="font-medium text-primary-text hover:underline">
                  Enter invite code first
                </Link>
              )}
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-text"
              >
                {formError}
              </div>
            ) : null}

            <FormField id="register-email" label="Email address" error={fieldErrors.email} required>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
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
              <Input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'register-password-error' : 'register-password-hint'
                }
              />
            </FormField>

            <FormField
              id="register-confirm"
              label="Confirm password"
              error={fieldErrors.confirmPassword}
              required
            >
              <Input
                id="register-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword ? 'register-confirm-error' : undefined
                }
              />
            </FormField>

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
            Already registered?{' '}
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

