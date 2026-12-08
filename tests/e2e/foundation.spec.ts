import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const VIEWPORTS = [
  { width: 320, height: 640, name: '320' },
  { width: 375, height: 812, name: '375' },
  { width: 390, height: 844, name: '390' },
  { width: 768, height: 1024, name: '768' },
  { width: 1024, height: 768, name: '1024' },
  { width: 1280, height: 800, name: '1280' },
  { width: 1440, height: 900, name: '1440' },
  { width: 1920, height: 1080, name: '1920' },
] as const

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'verification-artifacts/phase-1')

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

for (const vp of VIEWPORTS) {
  test(`responsive layout and zero overflow at ${vp.width}px on /dev/showcase`, async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const failedRequests: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.method()} ${req.url()}`)
    })

    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/dev/showcase', { waitUntil: 'networkidle' })

    await expect(
      page.getByRole('heading', { level: 1, name: /UI Foundation Showcase/i }),
    ).toBeVisible()

    // Verify no horizontal overflow
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth
    })
    expect(overflow, `Horizontal overflow detected at ${vp.width}px`).toBe(false)

    // Verify responsive nav behavior
    if (vp.width < 1024) {
      await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeVisible()
    } else {
      await expect(page.getByRole('complementary', { name: 'Sidebar' })).toBeVisible()
    }

    // Capture representative screenshots (mobile 375, tablet 768, desktop 1440)
    if (vp.width === 375 || vp.width === 768 || vp.width === 1440) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `showcase-light-${vp.name}.png`),
        fullPage: true,
      })

      // Switch to dark theme and capture
      await page.getByRole('button', { name: 'Dark theme' }).click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `showcase-dark-${vp.name}.png`),
        fullPage: true,
      })
    }

    expect(consoleErrors, 'Console errors detected').toEqual([])
    expect(failedRequests, 'Failed network requests detected').toEqual([])
  })
}

test('WCAG 2.2 AA accessibility audit on light and dark themes + keyboard drawer + reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/showcase', { waitUntil: 'networkidle' })

  const lightAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(lightAxe.violations, JSON.stringify(lightAxe.violations, null, 2)).toEqual([])

  await page.getByRole('button', { name: 'Dark theme' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)

  const darkAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(darkAxe.violations, JSON.stringify(darkAxe.violations, null, 2)).toEqual([])

  // Test mobile drawer open + Escape close via keyboard
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(page.getByRole('button', { name: 'Close navigation menu' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Close navigation menu' })).toBeHidden()
})

