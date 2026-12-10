import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  joinOpenRegistration,
  redeemRegistrationInvite,
  registerAndActivateAccount,
} from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { clearPendingInvite, getPendingInvite } from '@/features/auth/invite-storage'
import { toSafeErrorMessage } from '@/lib/errors'
import { getSupabaseClient } from '@/lib/supabase'

/**
 * Handles PKCE callbacks from both Email Confirmation links and Google OAuth.
 * Auto-activates accounts that completed the combined registration form (zero extra onboarding step),
 * while strictly enforcing server-side invite-only mode whenever enabled by an administrator.
 */
export function AuthCallbackPage() {
  const navigate = useNavigate()
  const { refreshAccountState } = useAuth()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function completeCallback() {
      try {
        const supabase = getSupabaseClient()
        const params = new URLSearchParams(window.location.search)
        const code = params.get('code')

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
          if (exchangeError) throw exchangeError
        }

        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (!session) {
          if (!cancelled) navigate('/login', { replace: true })
          return
        }

        let state = await refreshAccountState()
        if (!state) {
          if (!cancelled) navigate('/login', { replace: true })
          return
        }

        if (state.membership_status === 'suspended') {
          if (!cancelled) navigate('/suspended', { replace: true })
          return
        }

        if (state.membership_status === 'pending_deletion') {
          if (!cancelled) navigate('/unauthorized', { replace: true })
          return
        }

        // Redeem pending invite if user arrived via an invite link
        const pendingToken = getPendingInvite()
        if (!state.membership_status && pendingToken && state.email_confirmed) {
          try {
            await redeemRegistrationInvite(pendingToken)
            clearPendingInvite()
            state = await refreshAccountState()
          } catch {
            clearPendingInvite()
            if (!cancelled) navigate('/invite', { replace: true })
            return
          }
        }

        // Try seamless single-step activation using signup metadata (no extra onboarding step!)
        if (state && state.membership_status !== 'active') {
          const canAutoActivate =
            state.membership_status === 'pending_onboarding' || state.registration_mode === 'open'

          if (canAutoActivate) {
            try {
              await registerAndActivateAccount()
              state = await refreshAccountState()
            } catch {
              // If metadata lacked full_name (e.g., legacy admin-created or OAuth user),
              // ensure membership exists when open and fall back to /onboarding.
              if (
                state &&
                !state.membership_status &&
                state.registration_mode === 'open' &&
                state.email_confirmed
              ) {
                try {
                  await joinOpenRegistration()
                  state = await refreshAccountState()
                } catch {
                  // Handled by redirect checks below
                }
              }
            }
          }
        }

        if (cancelled || !state) return

        if (state.membership_status === 'active') {
          navigate('/', { replace: true })
        } else if (!state.email_confirmed) {
          navigate('/verify-email', { replace: true })
        } else if (!state.membership_status) {
          navigate('/invite', { replace: true })
        } else if (state.membership_status === 'pending_onboarding') {
          navigate('/onboarding', { replace: true })
        } else {
          navigate('/', { replace: true })
        }
      } catch (err) {
        if (!cancelled) {
          setError(toSafeErrorMessage(err, 'Unable to complete sign-in. The link may have expired.'))
        }
      }
    }

    void completeCallback()
    return () => {
      cancelled = true
    }
  }, [navigate, refreshAccountState])

  return (
    <AuthLayout title="Completing sign-in" subtitle="Activating your account and loading your dashboard">
      <Card>
        <CardContent className="space-y-4 pt-6">
          {error ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-text"
              >
                {error}
              </div>
              <Button asChild className="w-full">
                <Link to="/login">Return to sign in</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3" aria-busy="true">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
