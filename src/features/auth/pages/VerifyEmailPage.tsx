import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { resendVerificationEmail } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { toSafeErrorMessage } from '@/lib/errors'

export function VerifyEmailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, signOut } = useAuth()
  const email = user?.email ?? searchParams.get('email') ?? ''
  const [isResending, setIsResending] = useState(false)

  async function handleResend() {
    if (!email) return
    setIsResending(true)
    try {
      await resendVerificationEmail(email)
      toast.success('Confirmation link sent', {
        description: 'Open the link in your email to go straight to your dashboard.',
      })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthLayout
      title="Confirm your email"
      subtitle="One click opens your personal prayer dashboard — no code or extra setup required"
    >
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-muted">
            {email ? (
              <>
                We sent a single confirmation link to <strong className="text-text">{email}</strong>.
                Click the link to activate your account and open your dashboard immediately.
              </>
            ) : (
              'Click the confirmation link sent to your email address to activate your account and open your dashboard.'
            )}
          </p>
          {email ? (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleResend}
              isLoading={isResending}
            >
              Resend confirmation link
            </Button>
          ) : null}
        </CardContent>
        <CardFooter className="justify-between text-sm text-text-muted">
          <Link to="/login" className="font-medium text-primary-text hover:underline">
            Back to sign in
          </Link>
          {user ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut().then(() => navigate('/login', { replace: true }))}
            >
              Sign out
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
