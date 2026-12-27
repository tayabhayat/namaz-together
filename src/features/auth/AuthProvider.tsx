import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AuthContext } from '@/features/auth/auth-context'
import { clearPendingInvite } from '@/features/auth/invite-storage'
import type { AccountState } from '@/features/auth/types'
import { clearSensitiveCaches } from '@/lib/query-client'
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase'

async function fetchAccountStateFromServer(): Promise<AccountState | null> {
  if (!isSupabaseConfigured) return null
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_my_account_state')
  if (error || !data) return null
  return data as unknown as AccountState
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [accountState, setAccountState] = useState<AccountState | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured)
  const lastUserIdRef = useRef<string | null>(null)

  const refreshAccountState = useCallback(async (): Promise<AccountState | null> => {
    if (!isSupabaseConfigured) return null
    const next = await fetchAccountStateFromServer()
    setAccountState(next)
    return next
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false)
      return
    }

    const supabase = getSupabaseClient()
    let active = true

    async function init() {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession()
        if (!active) return
        setSession(initialSession)
        lastUserIdRef.current = initialSession?.user.id ?? null

        if (initialSession) {
          const state = await fetchAccountStateFromServer()
          if (active) setAccountState(state)
        } else {
          setAccountState(null)
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void init()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const nextUid = nextSession?.user.id ?? null
      const prevUid = lastUserIdRef.current

      // Clear all in-memory TanStack Query caches on sign-out or account switch
      if (event === 'SIGNED_OUT' || (prevUid && prevUid !== nextUid)) {
        clearSensitiveCaches()
        if (event === 'SIGNED_OUT') {
          clearPendingInvite()
        }
      }

      lastUserIdRef.current = nextUid
      setSession(nextSession)

      if (!nextSession) {
        setAccountState(null)
        setIsLoading(false)
        return
      }

      // Defer RPC fetch slightly outside auth callback per Supabase recommendation
      void fetchAccountStateFromServer().then((state) => {
        if (active) {
          setAccountState(state)
          setIsLoading(false)
        }
      })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signOut = useCallback(async (options?: { localOnly?: boolean }) => {
    clearSensitiveCaches()
    clearPendingInvite()
    const localOnly = Boolean(options?.localOnly)
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        const sub = await reg?.pushManager?.getSubscription()
        if (sub) {
          if (!localOnly && isSupabaseConfigured) {
            const supabase = getSupabaseClient()
            await supabase.rpc('revoke_my_push_by_endpoint', { p_endpoint: sub.endpoint })
          }
          await sub.unsubscribe().catch(() => undefined)
        }
        reg?.active?.postMessage({ type: 'CLEAR_USER_CACHES' })
        navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_USER_CACHES' })
      } catch {
        // Best-effort SW/push cleanup on sign out
      }
    }
    setAccountState(null)
    if (!isSupabaseConfigured || localOnly) {
      lastUserIdRef.current = null
      if (typeof window !== 'undefined') {
        try {
          for (const key of Object.keys(window.localStorage)) {
            if (key.startsWith('sb-')) window.localStorage.removeItem(key)
          }
          for (const key of Object.keys(window.sessionStorage)) {
            if (key.startsWith('sb-')) window.sessionStorage.removeItem(key)
          }
        } catch {
          // Ignore storage access errors
        }
      }
      setSession(null)
      return
    }
    const supabase = getSupabaseClient()
    await supabase.auth.signOut()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      accountState,
      isLoading,
      refreshAccountState,
      signOut,
    }),
    [session, accountState, isLoading, refreshAccountState, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

