import { chromium } from 'playwright'
const baseURL = process.env.APP_ORIGIN
if (!baseURL || !/^http:\/\/localhost:\d+$/.test(baseURL)) throw Error('Local demo only')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    colorScheme: 'light',
  })
  for (const lang of ['tr', 'en']) {
    await page.goto('/' + lang)
    await page.locator('.language').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: 'docs/images/mobile-' + lang + '.jpg',
      quality: 90,
      animations: 'disabled',
    })
  }
} finally {
  await browser.close()
}
