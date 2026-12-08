const INVITE_STORAGE_KEY = 'nt-pending-invite'

/**
 * Extracts an invite token from the URL fragment (/invite#t=...) so it is never
 * transmitted to servers or leaked via Referer headers, immediately removes the
 * fragment from browser history, and stores it in sessionStorage until redeemed.
 */
export function captureInviteFromHash(): string | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash
  if (!hash || hash.length < 2) return null

  const params = new URLSearchParams(hash.slice(1))
  const token = params.get('t')?.trim()
  if (!token) return null

  storePendingInvite(token)
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  return token
}

export function storePendingInvite(token: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(INVITE_STORAGE_KEY, token.trim())
  } catch {
    // Ignore storage errors
  }
}

export function getPendingInvite(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(INVITE_STORAGE_KEY)
  } catch {
    return null
  }
}

export function clearPendingInvite(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(INVITE_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

