// Pre-hydration theme initializer (external same-origin script so CSP forbids script-src 'unsafe-inline')
;(function () {
  try {
    var stored = localStorage.getItem('nt-theme')
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var resolved = stored === 'dark' || (stored !== 'light' && prefersDark) ? 'dark' : 'light'
    if (resolved === 'dark') {
      document.documentElement.classList.add('dark')
      document.documentElement.style.colorScheme = 'dark'
    } else {
      document.documentElement.style.colorScheme = 'light'
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
})()

