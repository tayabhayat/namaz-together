import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { joinOpenRegistration, redeemRegistrationInvite } from '@/features/auth/api'
import { useAuth } from '@/features/auth/auth-context'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { clearPendingInvite, getPendingInvite } from '@/features/auth/invite-storage'
import { toSafeErrorMessage } from '@/lib/errors'
import { getSupabaseClient } from '@/lib/supabase'

/**
 * Handles PKCE callbacks from both Email Verification and Google OAuth.
 * Enforces identical server-side invitation and membership rules for both providers.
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

        if (!state.email_confirmed) {
          if (!cancelled) navigate('/verify-email', { replace: true })
          return
        }

        // If authenticated and verified without membership yet, try pending invite or open registration
        if (!state.membership_status) {
          const pendingToken = getPendingInvite()
          if (pendingToken) {
            try {
              await redeemRegistrationInvite(pendingToken)
              clearPendingInvite()
              state = await refreshAccountState()
            } catch {
              // Keep user on /invite so they see clear feedback or enter another code
              clearPendingInvite()
              if (!cancelled) navigate('/invite', { replace: true })
              return
            }
          } else if (state.registration_mode === 'open') {
            await joinOpenRegistration()
            state = await refreshAccountState()
          }
        }

        if (cancelled || !state) return

        if (!state.membership_status) {
          navigate('/invite', { replace: true })
        } else if (state.membership_status === 'pending_onboarding') {
          navigate('/onboarding', { replace: true })
        } else if (state.membership_status === 'suspended') {
          navigate('/suspended', { replace: true })
        } else if (state.membership_status === 'pending_deletion') {
          navigate('/unauthorized', { replace: true })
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
    <AuthLayout title="Completing sign-in" subtitle="Verifying your session and membership">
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

