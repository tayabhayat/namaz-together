import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/auth-context'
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
 * Protects member routes using server-verified membership status keyed by auth.uid().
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
