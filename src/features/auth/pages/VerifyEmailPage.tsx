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
      toast.success('Verification email sent', {
        description: 'Check your inbox and follow the confirmation link.',
      })
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Email verification is required before redeeming an invitation"
    >
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-muted">
            {email ? (
              <>
                We sent a verification link to <strong className="text-text">{email}</strong>. Open
                the link in this browser to continue.
              </>
            ) : (
              'Open the verification link sent to your email address to continue.'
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
              Resend verification email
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

