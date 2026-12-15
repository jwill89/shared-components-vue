import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'
import { reachesAround } from './reach'

// What jsdom can't show of KitTermSearch: the page's search answering a moment after each key,
// picked from by keyboard, its chips' rows laid out a control's height apart with every Remove
// button reached over 44 px, its row wrapping on a phone, and axe in both schemes; and the
// highlight it shares with KitCombobox kept as the mouse leaves the box.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

test.use({ reducedMotion: 'reduce' })

/** The playground's search of keywords, and the line saying what it searched for last. */
function keywords(page: Page): { box: Locator; searched: Locator; section: Locator } {
  const section = page.locator('#controls')
  const box = section.getByRole('combobox', { name: 'Keywords' })
  return {
    // The search alone: the section holds other chips with Remove buttons of their own, and a
    // second term search.
    // A locator in `has` is found within the outer one, so it starts from the page, not the section.
    section: section.locator('.kit-term-search', {
      has: page.getByRole('combobox', { name: 'Keywords' }),
    }),
    box,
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

test('a term search given no-submit stands alone, its picks and removals the page’s to act on', async ({
  page,
}) => {
  await page.goto('/')
  const controls = page.locator('#controls')
  const box = controls.getByRole('combobox', { name: 'Muted terms' })
  const alone = controls.locator('.kit-term-search', {
    has: page.getByRole('combobox', { name: 'Muted terms' }),
  })
  const searched = controls.locator('.control-searched')
  await expect(alone.getByRole('button')).toHaveText([''])
  await expect(alone.getByRole('button')).toHaveAccessibleName('Remove tides')
  // With no Search button to join, the box rounds its end as it does its start.
  const corners = await alone.locator('.kit-term-search__box').evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.borderStartStartRadius, style.borderStartEndRadius]
  })
  expect(corners[1]).toBe(corners[0])
  expect(corners[1]).not.toBe('0px')

  await box.focus()
  await pick(page, box, 'dra', 'dragons')
  await expect(alone.locator('.kit-term-search__chip')).toHaveText(['tides', 'dragons'])
  // Enter in the empty box runs no search, the Keywords' or any.
  await page.keyboard.press('Enter')
  await expect(alone.locator('.kit-term-search__chip')).toHaveText(['tides', 'dragons'])
  await expect(searched).toHaveText('Searched for: nothing yet')
  await alone.getByRole('button', { name: 'Remove tides' }).click()
  await expect(alone.locator('.kit-term-search__chip')).toHaveText(['dragons'])
  await expect(box).toBeFocused()
})

for (const [name, typed, first] of [
  ['Keywords', 'dy', 'dystopia'],
  ['Books to borrow', 'dun', 'Dune'],
] as const) {
  test(`${name} keeps its highlight as the mouse leaves the box, and Enter picks it`, async ({
    page,
  }) => {
    await page.goto('/')
    const controls = page.locator('#controls')
    const box = controls.getByRole('combobox', { name, exact: true })
    // The pointer is over the box as the answer comes, then leaves it, which Reka read as leaving
    // the list and let go of the highlight while the box went on naming it.
    await box.click()
    await box.pressSequentially(typed)
    const option = page.getByRole('option', { name: first, exact: true })
    const id = (await option.getAttribute('id')) ?? ''
    await expect(box).toHaveAttribute('aria-activedescendant', id)
    await page.mouse.move(0, 0)
    await expect(option).toHaveAttribute('data-highlighted', '')
    await expect(box).toHaveAttribute('aria-activedescendant', id)
    await page.keyboard.press('Enter')
    // The chip goes in the box's own field: another field shows one of the same name.
    const field = controls.locator('.kit-form-field', {
      has: page.getByRole('combobox', { name, exact: true }),
    })
    await expect(field.getByRole('button', { name: `Remove ${first}`, exact: true })).toBeVisible()
  })
}
