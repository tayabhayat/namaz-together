import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { requestPasswordReset } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { forgotPasswordSchema } from '@/features/auth/schemas'
import { toSafeErrorMessage } from '@/lib/errors'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const parsed = forgotPasswordSchema.safeParse({ email })
    if (!parsed.success) {
      setEmailError(parsed.error.flatten().fieldErrors.email?.[0])
      return
    }
    setEmailError(undefined)
    setIsSubmitting(true)
    try {
      await requestPasswordReset(parsed.data.email)
      setSubmitted(true)
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We will send a password recovery link if an account exists for that email"
    >
      <Card>
        {submitted ? (
          <CardContent className="space-y-3 pt-6 text-sm text-text-muted">
            <p className="font-medium text-text">Check your inbox</p>
            <p>
              If an account matches <strong className="text-text">{email}</strong>, a password reset
              link has been sent. Follow the link to set a new password.
            </p>
          </CardContent>
        ) : (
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

              <FormField id="forgot-email" label="Email address" error={emailError} required>
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'forgot-email-error' : undefined}
                />
              </FormField>

              <Button type="submit" className="w-full" isLoading={isSubmitting}>
                Send reset link
              </Button>
            </CardContent>
          </form>
        )}
        <CardFooter className="justify-center text-sm text-text-muted">
          <Link to="/login" className="font-medium text-primary-text hover:underline">
            Return to sign in
          </Link>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}

