import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'
import { reachesAround } from './reach'

// What jsdom can't show of KitTermSearch: the page's search answering a moment after each key,
// picked from by keyboard, its chips' rows laid out a control's height apart with every Remove
// button reached over 44 px, its row wrapping on a phone, and axe in both schemes.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

test.use({ reducedMotion: 'reduce' })

/** The playground's search of keywords, and the line saying what it searched for last. */
function keywords(page: Page): { box: Locator; searched: Locator; section: Locator } {
  const section = page.locator('#controls')
  return {
    // The search alone: the section holds other chips with Remove buttons of their own.
    section: section.locator('.kit-term-search'),
    box: section.getByRole('combobox', { name: 'Keywords' }),
    searched: section.locator('.control-searched'),
  }
}

/** Types a term, waits for the page's answer to highlight `first`, and picks it by Enter. */
async function pick(page: Page, box: Locator, text: string, first: string): Promise<void> {
  await box.fill(text)
  const option = page.getByRole('option', { name: first, exact: true })
  await expect(box).toHaveAttribute(
    'aria-activedescendant',
    (await option.getAttribute('id')) ?? '',
  )
  await page.keyboard.press('Enter')
  await expect(box).toHaveValue('')
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a term search and its open list pass axe in the ${colorScheme} scheme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const { box } = keywords(page)
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
    await box.fill('d')
    await expect(page.getByRole('option', { name: 'dragons' })).toBeVisible()
    const results = await new AxeBuilder({ page })
      .include('[role="listbox"]')
      .withTags(AAA)
      .analyze()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })
}

test('a term search picks the first of each answer by Enter, and searches from an empty box', async ({
  page,
}) => {
  await page.goto('/')
  const { box, searched, section } = keywords(page)
  // An empty box offers no choice, so Enter there is the search, never a pick.
  await box.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(box).not.toHaveAttribute('aria-activedescendant')

  // One answer replaces another, and the first of each is the one highlighted.
  await box.fill('d')
  await expect(page.getByRole('option', { name: 'dragons' })).toBeVisible()
  await pick(page, box, 'dy', 'dystopia')
  await pick(page, box, '-tim', '-time travel')
  const chips = section.locator('.kit-term-search__chip')
  await expect(chips).toHaveText(['magic', 'dystopia', '-time travel'])

  await page.keyboard.press('Enter')
  await expect(searched).toHaveText('Searched for: magic, dystopia, -time travel')
  await page.keyboard.press('Backspace')
  await expect(chips).toHaveText(['magic', 'dystopia'])
  await section.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(searched).toHaveText('Searched for: magic, dystopia')
})

test('a term search’s chips sit in rows a control apart, each Remove pressed over 44 px', async ({
  page,
}) => {
  await page.goto('/')
  const { box, section } = keywords(page)
  const field = section.locator('.kit-term-search__box')
  const submit = section.getByRole('button', { name: 'Search', exact: true })
  const removes = section.getByRole('button', { name: /^Remove / })
  await box.focus()
  await pick(page, box, 'dy', 'dystopia')
  // One row: the box is a control's height, pressed over all of it, and each chip's Remove is
  // reached at every corner of 44 px round it, though the chip is drawn smaller.
  expect((await field.boundingBox())?.height).toBeCloseTo(44, 0)
  expect((await box.boundingBox())?.height).toBeCloseTo(44, 0)
  await expect(removes).toHaveCount(2)
  for (const remove of await removes.all()) {
    expect(await reachesAround(remove, 44)).toBe(true)
  }

  // Two rows, a control's height apart, so the Remove buttons' areas meet without overlapping:
  // a press between the rows lands on one or the other, and the browser's rounding gives the
  // lower row the last part of a pixel, as in a column of checkboxes.
  await pick(page, box, 'mem', 'memory')
  await pick(page, box, 'des', 'desert planets')
  await pick(page, box, 'tid', 'tides')
  await expect(removes).toHaveCount(5)
  const tops = await removes.evaluateAll((all) =>
    all.map((remove) => remove.getBoundingClientRect().top),
  )
  const rows = [...new Set(tops.map((top) => Math.round(top)))]
  expect(rows).toHaveLength(2)
  expect((rows[1] ?? 0) - (rows[0] ?? 0)).toBe(44)
  for (const remove of await removes.all()) {
    const drawn = await remove.boundingBox()
    expect([drawn?.width, drawn?.height]).toEqual([44, 44])
  }
  const height = (await field.boundingBox())?.height ?? 0
  expect(height).toBeCloseTo(88, 0)
  // The Search button is joined to the box, as tall as it.
  expect((await submit.boundingBox())?.height).toBeCloseTo(height, 0)
})

test('on a phone a term search keeps its box and Search together, and the page never sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  const { section } = keywords(page)
  const field = await section.locator('.kit-term-search__box').boundingBox()
  const submit = await section.getByRole('button', { name: 'Search', exact: true }).boundingBox()
  const unread = await section.getByRole('button', { name: 'Unread only' }).boundingBox()
  expect(submit?.y).toBe(field?.y)
  expect(unread?.y).toBeGreaterThan((field?.y ?? 0) + (field?.height ?? 0))
  const widths = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    screen: document.documentElement.clientWidth,
  }))
  expect(widths.page).toBeLessThanOrEqual(widths.screen)
})
