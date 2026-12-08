import { KeyRound, LogOut } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  getRegistrationMode,
  joinOpenRegistration,
  redeemRegistrationInvite,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import {
  captureInviteFromHash,
  clearPendingInvite,
  getPendingInvite,
  storePendingInvite,
} from '@/features/auth/invite-storage'
import { inviteTokenSchema } from '@/features/auth/schemas'
import type { RegistrationMode } from '@/features/auth/types'
import { toSafeErrorMessage } from '@/lib/errors'

export function InvitePage() {
  const navigate = useNavigate()
  const { session, accountState, refreshAccountState, signOut } = useAuth()

  const [token, setToken] = useState('')
  const [tokenError, setTokenError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registrationMode, setRegistrationMode] = useState<RegistrationMode>('invite_only')

  useEffect(() => {
    const fromHash = captureInviteFromHash()
    const pending = fromHash ?? getPendingInvite()
    if (pending) setToken(pending)

    void getRegistrationMode().then(setRegistrationMode).catch(() => {})
  }, [])

  useEffect(() => {
    if (accountState?.membership_status === 'active') {
      navigate('/', { replace: true })
    } else if (accountState?.membership_status === 'pending_onboarding') {
      navigate('/onboarding', { replace: true })
    } else if (accountState?.membership_status === 'suspended') {
      navigate('/suspended', { replace: true })
    }
  }, [accountState, navigate])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    const parsed = inviteTokenSchema.safeParse(token)
    if (!parsed.success) {
      setTokenError(parsed.error.issues[0]?.message ?? 'Enter a valid invitation code.')
      return
    }
    setTokenError(undefined)

    // If not signed in yet, store token in sessionStorage and continue to registration
    if (!session) {
      storePendingInvite(parsed.data)
      navigate('/register')
      return
    }

    if (accountState && !accountState.email_confirmed) {
      storePendingInvite(parsed.data)
      navigate('/verify-email')
      return
    }

    setIsSubmitting(true)
    try {
      await redeemRegistrationInvite(parsed.data)
      clearPendingInvite()
      await refreshAccountState()
      toast.success('Invitation accepted', {
        description: 'Complete your profile setup to continue.',
      })
      navigate('/onboarding', { replace: true })
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleOpenJoin() {
    if (!session) {
      navigate('/register')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      await joinOpenRegistration()
      await refreshAccountState()
      navigate('/onboarding', { replace: true })
    } catch (err) {
      setFormError(toSafeErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Invitation required"
      subtitle="Namaz Together is currently open to invited friends and family"
    >
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary-text" aria-hidden="true" />
            <CardTitle>Redeem your invitation</CardTitle>
          </div>
          <CardDescription>
            {session
              ? 'Your account is signed in, but you need an active invitation to access member features.'
              : 'Enter the single-use invitation code you received before creating your account.'}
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

            <FormField
              id="invite-token"
              label="Invitation code"
              hint="Invitation codes are single-use and expire automatically."
              error={tokenError}
              required
            >
              <Input
                id="invite-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your invitation code"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(tokenError)}
                aria-describedby={tokenError ? 'invite-token-error' : 'invite-token-hint'}
              />
            </FormField>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              {session ? 'Redeem invitation' : 'Continue to registration'}
            </Button>

            {registrationMode === 'open' ? (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={handleOpenJoin}
                disabled={isSubmitting}
              >
                Open registration is enabled — Join without a code
              </Button>
            ) : null}
          </CardContent>
        </form>

        <CardFooter className="justify-between text-sm text-text-muted">
          {session ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut().then(() => navigate('/login', { replace: true }))}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          ) : (
            <span className="w-full text-center">
              Already a member?{' '}
              <Link
                to="/login"
                className="font-medium text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                Sign in
              </Link>
            </span>
          )}
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}

