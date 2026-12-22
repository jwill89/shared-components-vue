import { expect, test as base, type Page } from '@playwright/test'
import { watchSecurity } from '../shared/test/e2e/security.js'

/**
 * Playwright's test, with every answer from the playground held to the shared security check:
 * its headers, what it names of the server, and its cookies.
 */
export const test = base.extend<{ security: undefined }>({
  security: [
    async ({ page, baseURL }, use) => {
      const watch = watchSecurity(page, { origin: baseURL })
      await use(undefined)
      expect(await watch.problems()).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

let appStyles = 0

/**
 * Adds an app's stylesheet to the page as a file of the playground's own, the way an app ships
 * one: the playground's policy refuses a style written into the page.
 */
export async function addAppStyle(page: Page, css: string): Promise<void> {
  appStyles += 1
  const path = `/e2e-app-style-${String(appStyles)}.css`
  await page.route(path, (route) => route.fulfill({ contentType: 'text/css', body: css }))
  await page.addStyleTag({ url: path })
}
