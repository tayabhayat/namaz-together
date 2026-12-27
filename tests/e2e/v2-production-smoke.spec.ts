import { expect, test, type Page } from '@playwright/test'

/**
 * V2 production smoke test.
 * Runs only when V2_SMOKE=1 and PLAYWRIGHT_BASE_URL points at a deployed environment,
 * because it creates a synthetic account (deleted afterwards) on that environment.
 */
const SMOKE_ENABLED = process.env.V2_SMOKE === '1'
const PASSWORD = 'V2Smoke!2026pass'

test.describe('V2 production smoke', () => {
  test.skip(!SMOKE_ENABLED, 'Set V2_SMOKE=1 and PLAYWRIGHT_BASE_URL to run the production smoke test')

  test('PWA shell, registration, five-tab mobile navigation and push setup render', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000)

    const consoleErrors: string[] = []
    const httpErrors: string[] = []
    const scriptBodies: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(err.message))
    page.on('response', (res) => {
      if (res.status() >= 400) {
        httpErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
      }
      if (res.url().endsWith('.js')) {
        void res
          .text()
          .then((body) => scriptBodies.push(body))
          .catch(() => undefined)
      }
    })

    await page.setViewportSize({ width: 375, height: 812 })

    // 1. Manifest + service worker registration
    const manifest = await request.get('/manifest.webmanifest')
    expect(manifest.status()).toBe(200)
    const manifestJson = await manifest.json()
    expect(manifestJson.display).toBe('standalone')
    expect(manifestJson.icons.length).toBeGreaterThan(0)

    await page.goto('/login', { waitUntil: 'networkidle' })
    const swState = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 'unsupported'
      const reg = await navigator.serviceWorker.getRegistration('/')
      return reg ? 'registered' : 'none'
    })
    expect(swState).toBe('registered')
    await page.screenshot({ path: 'verification-artifacts/v2-prod-login-375.png' })

    // 2. Register a synthetic account
    const email = `v2smoke+${Date.now()}@example.com`
    await page.goto('/register')
    await page.getByLabel('Full name').fill('V2 Smoke Test')
    await page.getByLabel('Email address').fill(email)
    await page.locator('input[type="password"]').first().fill(PASSWORD)
    await page.getByRole('checkbox').check({ force: true })
    await page.getByRole('button', { name: /create account|sign up|register/i }).click()

    await page.waitForURL('**/', { timeout: 60_000 })
    await expect(page.locator('nav[aria-label="Mobile bottom navigation"]')).toBeVisible()
    for (const label of ['Today', 'Progress', 'Friends', 'Circles', 'More']) {
      await expect(
        page.locator('nav[aria-label="Mobile bottom navigation"]').getByText(label, { exact: true }),
      ).toBeVisible()
    }
    await page.screenshot({ path: 'verification-artifacts/v2-prod-today-375.png', fullPage: true })

    // 3. Visit every bottom-tab destination
    for (const [path, heading] of [
      ['/calendar', 'Progress'],
      ['/community', 'Find Friends'],
      ['/circles', 'Prayer Circles'],
      ['/more', 'More'],
    ] as const) {
      await page.goto(path, { waitUntil: 'networkidle' })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(page.url()).toContain(path)
      void heading
    }

    // 4. Push setup must be available (VAPID key baked into the deployed bundle)
    await page.goto('/notifications', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const bodyText = await page.locator('body').innerText()
    expect(bodyText).not.toContain('Background Web Push keys are not configured')

    const vapidPublicKey = process.env.V2_EXPECT_VAPID_PUBLIC_KEY ?? ''
    if (vapidPublicKey) {
      expect(scriptBodies.join('\n')).toContain(vapidPublicKey)
    }

    await page.screenshot({
      path: 'verification-artifacts/v2-prod-notifications-375.png',
      fullPage: true,
    })

    // 5. Desktop layout sanity
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.locator('aside[aria-label="Sidebar"]')).toBeVisible()
    await page.screenshot({ path: 'verification-artifacts/v2-prod-today-1440.png' })

    // 6. Cleanly delete the disposable synthetic account via live delete-account Edge Function
    await page.goto('/settings', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Delete account/i }).click()
    await page.getByLabel(/Type "DELETE" to confirm/i).fill('DELETE')
    await page.getByRole('button', { name: /Permanently delete/i }).click()
    await page.waitForURL('**/login', { timeout: 60_000 })

    expect(
      consoleErrors.filter((e) => !/favicon|manifest/i.test(e)),
      `HTTP errors: ${httpErrors.join(' | ')}`,
    ).toEqual([])

    // Export the account email so the operator can confirm cleanup
    test.info().annotations.push({ type: 'synthetic-account-deleted', description: email })
  })
})

export type { Page }
