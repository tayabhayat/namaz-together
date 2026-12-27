import { createContext, useContext } from 'react'

export interface PwaContextValue {
  isStandalone: boolean
  isIos: boolean
  isOnline: boolean
  canPromptInstall: boolean
  updateAvailable: boolean
  swRegistration: ServiceWorkerRegistration | null
  dashboardPromptDismissed: boolean
  dismissDashboardPrompt: () => void
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  applyUpdate: () => void
  clearSwCaches: () => void
}

export const PwaContext = createContext<PwaContextValue | null>(null)

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext)
  if (!ctx) {
    throw new Error('usePwa must be used within PwaProvider')
  }
  return ctx
}

