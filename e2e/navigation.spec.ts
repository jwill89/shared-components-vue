import type { Page } from '@playwright/test'
import { addAppStyle, expect, test } from './fixtures'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'

// What jsdom can't show: the second wave's components as a browser runs them, by keyboard, and
// axe on each while it is open, in both schemes, with the AAA rules on. A menu leaves the page
// behind it as it is, so axe runs on the whole page with one open.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

test.use({ reducedMotion: 'reduce' })

/** Each open part, as a person opens it, and what to wait for before axe runs. */
const OPENS = [
  {
    what: 'a popover',
    open: async (page: Page) => {
      await page.getByRole('button', { name: 'Who can see this shelf?' }).click()
      await expect(page.getByRole('dialog', { name: 'Who can see this shelf?' })).toBeVisible()
    },
  },
  {
    what: 'a date picker’s calendar',
    open: async (page: Page) => {
      await page.getByRole('button', { name: 'Choose a date' }).first().click()
      await expect(page.locator('.kit-calendar')).toBeVisible()
    },
  },
  {
    what: 'a drawer',
    open: async (page: Page) => {
      await page.getByRole('button', { name: 'Show the history' }).click()
      await expect(page.getByRole('dialog', { name: 'History' })).toBeVisible()
    },
  },
] as const

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in the ${colorScheme} scheme`, () => {
    test.use({ colorScheme })

    test('an open menu passes axe, on the whole page', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Shelf actions' }).click()
      await expect(page.getByRole('menu', { name: 'Shelf actions' })).toBeVisible()
      expect(await axeViolations(page, { tags: AAA })).toEqual([])
    })

    for (const { what, open } of OPENS) {
      test(`${what}, open, passes axe`, async ({ page }) => {
        await page.goto('/')
        await open(page)
        expect(await axeViolations(page, { tags: AAA })).toEqual([])
      })
    }
  })
}

test('tabs move by the arrow keys and choose on Enter', async ({ page }) => {
  await page.goto('/')
  const books = page.getByRole('tab', { name: 'Books' })
  await books.focus()
  await page.keyboard.press('ArrowRight')
  const loans = page.getByRole('tab', { name: 'Loans' })
  await expect(loans).toBeFocused()
  await expect(books).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(loans).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#navigation').getByRole('tabpanel')).toHaveText(
    'Two out on loan, one overdue.',
  )
})

test('a menu runs its item by keyboard and gives focus back', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Shelf actions' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('.kit-toast', { hasText: 'Shelf copied' })).toBeVisible()
  await expect(button).toBeFocused()
})

test('a menu’s plain items line up with its label, and a choice’s words after its check', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Shelf actions' }).click()
  const menu = page.getByRole('menu', { name: 'Shelf actions' })
  const start = (element: Element): number =>
    element.getBoundingClientRect().left + parseFloat(getComputedStyle(element).paddingLeft)
  const label = await menu.getByText('Order', { exact: true }).evaluate(start)
  const item = await menu.getByRole('menuitem', { name: 'Copy the shelf' }).evaluate(start)
  const choice = await menu.getByRole('menuitemradio', { name: 'By author' }).evaluate(start)
  expect(item).toBe(label)
  expect(choice).toBeGreaterThan(label)
})

test('a menu’s link reads as its other items, over the page’s own rule for links', async ({
  page,
}) => {
  await page.goto('/')
  // An app's base stylesheet colors and underlines its links, in the layer under the kit's.
  await addAppStyle(
    page,
    '@layer base { a { color: rgb(200, 0, 0); text-decoration: underline; } }',
  )
  await page.getByRole('button', { name: 'Record links' }).click()
  const menu = page.getByRole('menu', { name: 'Record links' })
  const looks = (element: Element) => {
    const style = getComputedStyle(element)
    return [style.color, style.textDecorationLine]
  }
  const words = await menu.evaluate((element) => getComputedStyle(element).color)
  for (const name of ['Go to the record', 'The kit’s source']) {
    expect(await menu.getByRole('menuitem', { name }).evaluate(looks)).toEqual([words, 'none'])
  }
})

test('a field in a popover draws at the size of every other field, and a help note small', async ({
  page,
}) => {
  await page.goto('/')
  const size = (element: Element): number => parseFloat(getComputedStyle(element).fontSize)
  const elsewhere = await page
    .locator('#fields')
    .getByLabel('Title', { exact: true })
    .evaluate(size)

  await page.getByRole('button', { name: 'Give it a nickname' }).click()
  const inPopover = await page.getByLabel('Nickname', { exact: true }).evaluate(size)
  expect(inPopover).toBe(elsewhere)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'About the waitlist' }).click()
  const note = await page.getByText('People who asked for a copy').evaluate(size)
  expect(note).toBeLessThan(elsewhere)
})

test('a date picker stands as tall as a text box beside it', async ({ page }) => {
  await page.goto('/')
  const height = (element: Element): number => element.getBoundingClientRect().height
  const picker = await page.locator('.kit-date-picker').first().evaluate(height)
  // A text box is drawn by the edge round it and its places.
  const box = await page
    .locator('#fields')
    .getByLabel('Title', { exact: true })
    .locator('xpath=..')
    .evaluate(height)
  expect(picker).toBe(box)
})

test('pagination moves by its buttons and goes straight to a page typed', async ({ page }) => {
  await page.goto('/')
  const pages = page.getByRole('navigation', { name: 'Pages of the catalog' })
  await expect(pages.getByRole('button', { name: 'Page 5' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await pages.getByRole('button', { name: 'Next' }).click()
  await expect(pages.getByRole('button', { name: 'Page 6' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const box = pages.getByLabel('Go to page')
  await box.fill('33')
  await box.press('Enter')
  await expect(pages.getByRole('button', { name: 'Page 33' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('on a phone, pagination keeps to one line, saying where the list stands', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  const pages = page.getByRole('navigation', { name: 'Pages of the catalog' })
  await expect(pages.getByText('Page 5 of 40')).toBeVisible()
  await expect(pages.getByRole('button', { name: 'Page 5' })).toBeHidden()
  const previous = await pages.getByRole('button', { name: 'Previous' }).boundingBox()
  const next = pages.getByRole('button', { name: 'Next' })
  const after = await next.boundingBox()
  expect(after?.y).toBe(previous?.y)
  await next.click()
  await expect(pages.getByText('Page 6 of 40')).toBeVisible()
})

test('a date is typed in its parts, and the due date can’t come before the lending date', async ({
  page,
}) => {
  await page.goto('/')
  const due = page.getByRole('group', { name: 'Due by' })
  await due.getByRole('spinbutton').first().click()
  await page.keyboard.type('11152026')
  await expect(due.getByRole('spinbutton')).toHaveText(['11', '15', '2026'])

  await due.getByRole('button', { name: 'Choose a date' }).click()
  const calendar = page.locator('.kit-calendar')
  await expect(calendar.getByRole('button', { name: /November 1, 2026/ })).toHaveAttribute(
    'data-disabled',
    '',
  )
})

test('a link card is pressed anywhere on it, and its ring goes round the whole card', async ({
  page,
}) => {
  await page.goto('/')
  const events = page.locator('#navigation').getByRole('list', { name: 'Events' })
  const card = events.getByRole('article').first()
  const link = card.getByRole('link', { name: 'Winter book swap', exact: true })
  await card.scrollIntoViewIfNeeded()
  const box = await card.boundingBox()
  if (!box) {
    throw new Error('The card isn’t laid out.')
  }
  // Just inside each corner, and on the details, what lies on top is the link.
  for (const [x, y] of [
    [4, 4],
    [box.width - 4, 4],
    [4, box.height - 4],
    [box.width - 4, box.height - 4],
    [box.width / 2, box.height - 30],
  ] as const) {
    const pressed = await page.evaluate(
      ([left, top]) => document.elementFromPoint(left, top)?.closest('a')?.textContent,
      [box.x + x, box.y + y] as const,
    )
    expect(pressed).toBe('Winter book swap')
  }
  await page.mouse.click(box.x + box.width - 6, box.y + box.height - 6)
  await expect(page).toHaveURL(/#navigation$/)

  await link.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(link).toBeFocused()
  const ring = await link.evaluate((element) => {
    const area = getComputedStyle(element, '::after')
    return { style: area.outlineStyle, width: parseFloat(area.width) }
  })
  expect(ring.style).toBe('solid')
  expect(Math.abs(ring.width - box.width)).toBeLessThan(1)

  // Cards in one row are one height, whatever each holds.
  const heights = await events
    .getByRole('article')
    .evaluateAll((cards) => cards.map((each) => each.getBoundingClientRect()))
  const row = heights.filter((each) => Math.abs(each.top - (heights[0]?.top ?? 0)) < 1)
  expect(row.length).toBeGreaterThan(1)
  expect(
    Math.max(...row.map((r) => r.height)) - Math.min(...row.map((r) => r.height)),
  ).toBeLessThan(1)
})
