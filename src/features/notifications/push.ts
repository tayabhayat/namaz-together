export type PushSupportState =
  | 'supported'
  | 'ios_needs_homescreen'
  | 'unsupported'
  | 'missing_vapid'

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser'
  const ua = navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone / iPad'
  if (/android/i.test(ua)) return 'Android Browser'
  if (/edg\//i.test(ua)) return 'Desktop Edge'
  if (/firefox/i.test(ua)) return 'Desktop Firefox'
  if (/chrome/i.test(ua)) return 'Desktop Chrome'
  if (/safari/i.test(ua)) return 'Desktop Safari'
  return 'Web Browser'
}

export function detectPushSupport(params: {
  isIos: boolean
  isStandalone: boolean
}): PushSupportState {
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!vapidPublicKey || typeof vapidPublicKey !== 'string') {
    return 'missing_vapid'
  }
  if (params.isIos && !params.isStandalone) {
    return 'ios_needs_homescreen'
  }
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return 'unsupported'
  }
  return 'supported'
}

export async function getCurrentPushEndpoint(): Promise<string | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = await reg?.pushManager?.getSubscription()
    return sub?.endpoint ?? null
  } catch {
    return null
  }
}

export async function subscribeBrowserToPush(): Promise<{
  endpoint: string
  p256dh: string
  auth: string
  deviceLabel: string
}> {
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!vapidPublicKey) {
    throw new Error('vapid_not_configured')
  }
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey)
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as BufferSource,
    })
  }
  const json = sub.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!sub.endpoint || !p256dh || !auth) {
    throw new Error('invalid_push_subscription')
  }
  return {
    endpoint: sub.endpoint,
    p256dh,
    auth,
    deviceLabel: getDeviceLabel(),
  }
}

