import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { AccountState } from '@/features/auth/types'

export interface AuthContextValue {
  session: Session | null
  user: User | null
  accountState: AccountState | null
  isLoading: boolean
  refreshAccountState: () => Promise<AccountState | null>
  signOut: (options?: { localOnly?: boolean }) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

