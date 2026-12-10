import { MailCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { resendVerificationEmail } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { toSafeErrorMessage } from '@/lib/errors'
import { isSupabaseConfigured } from '@/lib/supabase'

function GuardLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <div className="w-full max-w-md space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}

/**
 * Protects member routes using server-verified membership status.
 * Active members can always access personal tracking (even if email verification
 * is pending under an unverified-session auth flow); community & sensitive features
 * separately enforce verified email both in RequireVerifiedEmail and PostgreSQL RLS/RPCs.
 *
 * NOTE: Client route guards are strictly for UX; PostgreSQL RLS is the true authorization boundary.
 */
export function RequireActiveMember({ children }: { children: ReactNode }) {
  const { session, accountState, isLoading } = useAuth()
  const location = useLocation()

  if (!isSupabaseConfigured) {
    return <>{children}</>
  }

  if (isLoading) {
    return <GuardLoading />
  }

  if (!session) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  if (!accountState) {
    return <GuardLoading />
  }

  if (accountState.membership_status === 'suspended') {
    return <Navigate to="/suspended" replace />
  }

  if (accountState.membership_status === 'pending_deletion') {
    return <Navigate to="/unauthorized" replace />
  }

  if (accountState.membership_status === 'active') {
    return <>{children}</>
  }

  if (!accountState.email_confirmed) {
    return <Navigate to="/verify-email" replace />
  }

  if (!accountState.membership_status) {
    return (
      <Navigate
        to={accountState.registration_mode === 'invite_only' ? '/invite' : '/auth/callback'}
        replace
      />
    )
  }

  if (accountState.membership_status === 'pending_onboarding') {
    return <Navigate to="/onboarding" replace />
  }

  return <>{children}</>
}

/**
 * Guards community, circles, and challenges UI behind verified email ownership.
 * Enforced server-side via private.is_email_confirmed() in PostgreSQL RPCs and triggers.
 */
export function RequireVerifiedEmail({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const { user, accountState } = useAuth()
  const [resending, setResending] = useState(false)

  if (!isSupabaseConfigured || !accountState || accountState.email_confirmed) {
    return <>{children}</>
  }

  async function handleResend() {
    if (!user?.email) return
    setResending(true)
    try {
      await resendVerificationEmail(user.email)
      toast.success('Verification link sent to your email')
    } catch (err) {
      toast.error(toSafeErrorMessage(err))
    } finally {
      setResending(false)
    }
  }

  return (
    <AppShell
      title={title}
      subtitle="Email verification is required before participating in community features"
    >
      <Card className="mx-auto max-w-lg">
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-text">Confirm your email to continue</h2>
            <p className="text-sm text-text-muted">
              Your personal prayer dashboard is ready right away. Click the confirmation link we
              sent to <strong className="text-text">{user?.email ?? 'your inbox'}</strong> to
              unlock community directory, circles, and sharing features.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {user?.email ? (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleResend()}
                isLoading={resending}
              >
                Resend verification link
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to="/">Return to Dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}

export function RequireSession({ children }: { children: ReactNode }) {
  const { session, isLoading } = useAuth()

  if (!isSupabaseConfigured) {
    return <>{children}</>
  }

  if (isLoading) {
    return <GuardLoading />
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

/**
 * Protects admin UI routes. Always paired with server-side admin_roles checks in PostgreSQL.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { accountState, isLoading } = useAuth()

  if (!isSupabaseConfigured) {
    return <>{children}</>
  }

  if (isLoading || !accountState) {
    return <GuardLoading />
  }

  if (!accountState.is_admin) {
    return <Navigate to="/unauthorized" replace />
  }

  return <>{children}</>
}
