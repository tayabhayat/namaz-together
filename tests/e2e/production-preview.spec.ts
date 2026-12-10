import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

const IS_PROD_PREVIEW = process.env.VERIFY_PROD_PREVIEW === 'true'
const SUPABASE_URL = 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'

test.describe('Journey I: Production-equivalent build & strict CSP preview verification', () => {
  test.skip(!IS_PROD_PREVIEW, 'Runs exclusively against vite preview with VERIFY_PROD_PREVIEW=true')

  test('serves strict security headers, blocks /dev/showcase, runs theme-init cleanly, and passes CSP with 0 violations', async ({
    page,
  }) => {
    const adminService = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const suffix = Math.random().toString(36).slice(2, 8)
    const email = `prodprev_${suffix}@example.test`
    const password = `ProdPrev!_${suffix}_12`
    const createdIds: string[] = []
    const consoleErrors: string[] = []
    const cspViolations: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text()
        consoleErrors.push(text)
        if (text.toLowerCase().includes('content security policy')) {
          cspViolations.push(text)
        }
      }
    })

    try {
      // 1. Verify exact HTTP security headers on production preview
      const loginResp = await page.goto('/login', { waitUntil: 'networkidle' })
      expect(loginResp?.status()).toBe(200)
      const headers = loginResp?.headers() ?? {}
      expect(headers['x-frame-options']).toBe('DENY')
      expect(headers['x-content-type-options']).toBe('nosniff')
      expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
      expect(headers['cross-origin-opener-policy']).toBe('same-origin')
      expect(headers['permissions-policy']).toContain('camera=()')
      expect(headers['permissions-policy']).toContain('microphone=()')
      expect(headers['permissions-policy']).toContain('geolocation=(self)')
      expect(headers['content-security-policy']).toContain("script-src 'self'")
      expect(headers['content-security-policy']).not.toContain("'unsafe-eval'")
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")

      // 2. Verify /dev/showcase is NOT accessible in production build
      await page.goto('/dev/showcase', { waitUntil: 'networkidle' })
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()

      // 3. Provision a synthetic active member and test authenticated routes under strict CSP
      const { data: u } = await adminService.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
      if (!u.user) throw new Error('Create preview user failed')
      createdIds.push(u.user.id)
      await adminService.from('admin_roles').insert({ user_id: u.user.id, role: 'super_admin' })

      const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      await client.auth.signInWithPassword({ email, password })
      const { data: inv } = await client.rpc('issue_registration_invite', { p_expires_in_hours: 24 })
      await client.rpc('redeem_registration_invite', {
        p_token: (inv as { token: string }).token,
      })
      await client.rpc('complete_onboarding', {
        p_username: `prodprev_${suffix}`,
        p_display_name: 'Preview Tester',
      })

      await page.goto('/login', { waitUntil: 'networkidle' })
      await page.getByLabel(/Email address/i).fill(email)
      await page.getByLabel(/^Password/i).fill(password)
      await page.getByRole('button', { name: /^Sign in$/i }).click()
      await expect(page).toHaveURL(/\/$/)

      // Verify theme-init + dark toggle persists across hard reload under strict CSP
      await page.getByRole('button', { name: 'Dark theme' }).click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.locator('html')).toHaveClass(/dark/)

      // Navigate across lazy-loaded chunks under strict CSP
      for (const route of ['/calendar', '/analytics', '/prayer-times', '/community', '/circles', '/qaza', '/admin']) {
        await page.goto(route, { waitUntil: 'networkidle' })
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      }

      expect(cspViolations, `CSP violations: ${cspViolations.join('; ')}`).toEqual([])
      expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    } finally {
      for (const uid of createdIds) {
        await adminService.auth.admin.deleteUser(uid)
      }
    }
  })
})

