import { test, expect } from '@playwright/test'
import { sections } from '../lib/challenges'
test('insights and worker are private', async ({ request }) => {
  for (const section of [...sections, 'stream']) {
    const path = '/api/admin/insights/' + section
    expect((await request.get(path)).status()).toBe(403)
    expect((await request.post(path, { data: {} })).status()).toBe(403)
  }
  expect((await request.post('/api/monitor')).status()).toBe(403)
})
test('mobile guide and tablet fit in all languages', async ({ page }) => {
  for (const lang of ['tr', 'en', 'es', 'ar'])
    for (const width of [360, 768]) {
      await page.setViewportSize({ width, height: 850 })
      await page.goto('/' + lang + '/donate')
      await page.locator('.guide summary').click()
      await expect(page.locator('.guide li')).toHaveCount(5)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
})
