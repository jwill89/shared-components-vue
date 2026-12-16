import { expect, test } from '@playwright/test'
import { contrastRatio, parseComputedColor } from '../src/tokens/contrast'

// What jsdom can't show: the page header, panels, alerts and states as a browser draws them.

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every alert and the failed state hold their words at 7:1 in the ${colorScheme} scheme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    // contrast.spec.ts measures the washes from the tokens; this measures what the browser
    // makes of the components' own color-mix(), so the two can't drift apart.
    const pairs = await page.locator('.kit-alert, .kit-error-state').evaluateAll((washed) =>
      washed.map((element) => ({
        ink: getComputedStyle(element).color,
        wash: getComputedStyle(element).backgroundColor,
      })),
    )
    expect(pairs.length).toBeGreaterThanOrEqual(5)
    for (const { ink, wash } of pairs) {
      const front = parseComputedColor(ink)
      const back = parseComputedColor(wash)
      expect(front && back, `${ink} on ${wash}`).toBeTruthy()
      if (front && back) {
        expect(contrastRatio(front.rgb, back.rgb)).toBeGreaterThanOrEqual(7)
      }
    }
  })
}

test('the page opens with one h1 and a trail of the pages above it', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' })
  // A screen reader hears the link and no separator.
  await expect(trail).toMatchAriaSnapshot(`
    - navigation "Breadcrumb":
      - list:
        - listitem:
          - link "shared-components-vue"
  `)
  // Each panel is a region named by its heading.
  await expect(page.getByRole('region', { name: 'Buttons' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Alerts and states' })).toBeVisible()
})

test('an alert that appears while the page is open is read out at once', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Show a live alert' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'The shelf was deleted elsewhere' }),
  ).toBeVisible()
})

test('a failed load tries again, and waits while it does', async ({ page }) => {
  await page.goto('/')
  const failed = page.getByRole('alert').filter({ hasText: 'Couldn’t load the shelves' })
  const again = failed.getByRole('button', { name: 'Try again' })
  await again.click()
  await expect(again).toHaveAttribute('aria-busy', 'true')
  await expect(failed).toContainText('Still failing (1).')
})

test('a loading state draws its ring large and its words at the size around them', async ({
  page,
}) => {
  await page.goto('/')
  const loading = page.locator('.kit-loading-state')
  const sizes = await loading.evaluate((element) => {
    const size = (selector: string): number =>
      parseFloat(getComputedStyle(element.querySelector(selector) ?? element).fontSize)
    return {
      around: parseFloat(getComputedStyle(element).fontSize),
      ring: size('.kit-spinner__ring'),
      words: size('.kit-spinner__label'),
    }
  })
  expect(sizes.words).toBe(sizes.around)
  expect(sizes.ring).toBeGreaterThan(sizes.around)
})

test('a badge keeps the body face where what holds it takes another, as a heading may', async ({
  page,
}) => {
  await page.goto('/')
  const badge = page.locator('.kit-badge', { hasText: 'Owner' })
  const faces = await badge.evaluate((element) => {
    // An app's display face, on what holds the badge, as a heading's would be.
    if (element.parentElement) {
      element.parentElement.style.fontFamily = 'Georgia, serif'
    }
    return {
      badge: getComputedStyle(element).fontFamily,
      body: getComputedStyle(document.documentElement).getPropertyValue('--kit-font-body').trim(),
    }
  })
  expect(faces.badge).toBe(faces.body)
})

test('square pills leave the circles round', async ({ page }) => {
  await page.goto('/')
  // An app whose chrome is square, and whose circles stay round.
  await page.evaluate(() => document.documentElement.style.setProperty('--kit-radius-pill', '0px'))
  const radius = (selector: string): Promise<string> =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).borderTopLeftRadius)
  for (const pill of ['.kit-badge', '.kit-chip', '.kit-progress__track', '.kit-slider__track']) {
    expect(await radius(pill), pill).toBe('0px')
  }
  for (const circle of ['.kit-switch__track', '.kit-switch__thumb', '.kit-slider__thumb']) {
    expect(await radius(circle), circle).not.toBe('0px')
  }
})

test('an app’s base rules for its own buttons and their icons change none of the kit’s', async ({
  page,
}) => {
  await page.goto('/')
  // Each button's size, and where its icon sits in it.
  const measure = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('button, [role="button"]')].map((button) => {
        const box = button.getBoundingClientRect()
        const icon = button.querySelector('svg')?.getBoundingClientRect()
        return {
          button: `${button.getAttribute('class') ?? ''} ${button.getAttribute('aria-label') ?? button.textContent.trim().slice(0, 30)}`,
          height: Math.round(box.height),
          width: Math.round(box.width),
          icon: icon ? Math.round(icon.x - box.x) : null,
        }
      }),
    )
  const before = await measure()
  // Senpan's: a touch target's height on every button, and its icons spaced from their words.
  await page.addStyleTag({
    content: '@layer base { button { min-height: 44px } button svg { margin-right: 0.5em } }',
  })
  expect(await measure()).toEqual(before)
})

test('the highlight writes every panel’s title, fold’s heading and sort arrow, and draws every progress bar', async ({
  page,
}) => {
  await page.goto('/')
  // A color of its own, so a part drawn in the text or the accent can't pass for it.
  await page.addStyleTag({ content: ':root { --kit-highlight: rgb(0, 102, 51); }' })
  const drawn = await page.evaluate(() =>
    Object.fromEntries(
      [
        ['title', '.kit-page-panel__title', 'color'],
        ['fold', '.kit-disclosure__trigger', 'color'],
        ['sort', '.kit-data-table__sort-icon', 'color'],
        ['bar', '.kit-progress__bar', 'backgroundColor'],
      ].map(([part, selector, property]) => {
        const all = [...document.querySelectorAll(selector ?? '')]
        const colors = new Set(
          all.map((el) => getComputedStyle(el)[property as 'color' | 'backgroundColor']),
        )
        return [part, { count: all.length, colors: [...colors] }]
      }),
    ),
  )
  for (const part of ['title', 'fold', 'sort', 'bar']) {
    expect(drawn[part]?.count, part).toBeGreaterThan(0)
    expect(drawn[part]?.colors, part).toEqual(['rgb(0, 102, 51)'])
  }
})
