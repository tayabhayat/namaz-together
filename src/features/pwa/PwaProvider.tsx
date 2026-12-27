import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PwaContext, type PwaContextValue } from '@/features/pwa/pwa-context'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_KEY = 'nt_install_prompt_dismissed'

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
  )
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isTouchMac =
    window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints ?? 0) > 1
  return /iphone|ipad|ipod/i.test(ua) || isTouchMac
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [isStandalone, setIsStandalone] = useState(detectStandalone)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [dashboardPromptDismissed, setDashboardPromptDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  const refreshingRef = useRef(false)
  const updateRequestedRef = useRef(false)
  const isIos = useMemo(detectIos, [])

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    const mql = window.matchMedia?.('(display-mode: standalone)')
    const handleDisplayChange = () => setIsStandalone(detectStandalone())
    mql?.addEventListener?.('change', handleDisplayChange)

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }
    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsStandalone(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      mql?.removeEventListener?.('change', handleDisplayChange)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const shouldRegister = import.meta.env.PROD || import.meta.env.VITE_ENABLE_SW === 'true'
    if (!shouldRegister) return

    let active = true

    const handleControllerChange = () => {
      if (!updateRequestedRef.current || refreshingRef.current) return
      refreshingRef.current = true
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (!active) return
        setSwRegistration(reg)

        if (reg.waiting) {
          setUpdateAvailable(true)
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true)
            }
          })
        })
      })
      .catch(() => undefined)

    return () => {
      active = false
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
    }
  }, [])

  const dismissDashboardPrompt = useCallback(() => {
    setDashboardPromptDismissed(true)
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore storage errors
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable'
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    if (choice.outcome === 'accepted') {
      setIsStandalone(true)
    }
    return choice.outcome
  }, [deferredPrompt])

  const applyUpdate = useCallback(() => {
    const waiting = swRegistration?.waiting
    if (!waiting) return
    updateRequestedRef.current = true
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }, [swRegistration])

  const clearSwCaches = useCallback(() => {
    const controller = navigator.serviceWorker?.controller ?? swRegistration?.active
    controller?.postMessage({ type: 'CLEAR_USER_CACHES' })
  }, [swRegistration])

  const value = useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      isIos,
      isOnline,
      canPromptInstall: Boolean(deferredPrompt),
      updateAvailable,
      swRegistration,
      dashboardPromptDismissed,
      dismissDashboardPrompt,
      promptInstall,
      applyUpdate,
      clearSwCaches,
    }),
    [
      isStandalone,
      isIos,
      isOnline,
      deferredPrompt,
      updateAvailable,
      swRegistration,
      dashboardPromptDismissed,
      dismissDashboardPrompt,
      promptInstall,
      applyUpdate,
      clearSwCaches,
    ],
  )

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>
}

