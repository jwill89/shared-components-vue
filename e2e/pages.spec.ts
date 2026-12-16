import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'

// What jsdom can't show of what the kit's own components gained: a small button's press area, a
// search the page runs, a list of links on a phone, a dialog only its own buttons close, a
// question with more answers, a toast's Undo, the viewer opened from anywhere with the app's own
// button in it, and a table's choice of page size, with axe on each in both schemes.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

test.use({ reducedMotion: 'reduce' })

/** The section of the playground that holds them. */
function layout(page: Page): Locator {
  return page.locator('#layout')
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the pages and overlays pass axe, folded open, in the ${colorScheme} scheme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await layout(page).getByRole('button', { name: 'The library' }).click()
    await layout(page).getByRole('tab', { name: 'Drafts' }).click()
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
  })
}

test('a small button is drawn smaller but pressed over 44 px', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Edit the loan' })
  const box = await button.boundingBox()
  expect(box?.height).toBeGreaterThanOrEqual(44)
  const drawn = await button.evaluate(
    (element) => parseFloat(getComputedStyle(element, '::before').height) || 0,
  )
  expect(drawn).toBeLessThan(40)
})

test('a crumb in the page header is pressed over 44 px each way', async ({ page }) => {
  await page.goto('/')
  const crumb = page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'shared-components-vue' })
  const box = await crumb.boundingBox()
  expect(box?.height).toBeGreaterThanOrEqual(44)
  expect(box?.width).toBeGreaterThanOrEqual(44)
})

test('a crumb shorter than its press area starts in line with the title', async ({ page }) => {
  await page.goto('/')
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' })
  // The playground's one crumb is long; a short name ("Up") is narrower than its 44 px.
  await trail
    .getByRole('link', { name: 'shared-components-vue' })
    .evaluate((link) => (link.textContent = 'Up'))
  const crumb = trail.getByRole('link', { name: 'Up', exact: true })
  const wordsStart = (element: Element): number => {
    const words = document.createRange()
    words.selectNodeContents(element)
    return words.getBoundingClientRect().left
  }
  const title = await page.getByRole('heading', { level: 1 }).evaluate(wordsStart)
  expect((await crumb.boundingBox())?.width).toBeGreaterThanOrEqual(44)
  expect(Math.abs((await crumb.evaluate(wordsStart)) - title)).toBeLessThan(1)
})

test('a combobox the page searches shows what the page finds, and one with a most counts', async ({
  page,
}) => {
  await page.goto('/')
  const box = page.getByRole('combobox', { name: 'Books to borrow' })
  await box.fill('dun')
  await expect(page.getByRole('option', { name: 'Dune' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('1 of 3 chosen')).toBeVisible()
})

test('a list of links folds behind its button on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Settings' })
  // The button says the page on screen after the list's name.
  const toggle = nav.getByRole('button', { name: 'Settings Passkeys' })
  await expect(nav.getByRole('link', { name: 'Profile' })).toBeHidden()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(nav.getByRole('link', { name: 'Passkeys' })).toHaveAttribute('aria-current', 'page')

  // As the window widens past where it folds, the list stands open with no button.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(toggle).toBeHidden()
  await expect(nav.getByRole('link', { name: 'Profile' })).toBeVisible()
  await page.setViewportSize({ width: 375, height: 800 })
  await expect(toggle).toBeVisible()
})

test('a folded heading marks the page on screen, and the list keeps its folds', async ({
  page,
}) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Settings' })
  const you = nav.getByRole('button', { name: 'You' })
  const library = nav.getByRole('button', { name: 'The library' })
  await expect(you).toHaveAttribute('aria-expanded', 'true')
  // Each heading is drawn once, as its button; a link with none keeps its place after them.
  await expect(nav.getByText('You', { exact: true })).toHaveCount(1)
  // Folded links are hidden from the roles, so every link is found by its class.
  await expect(nav.locator('.kit-nav-list__link')).toHaveText([
    /Profile/,
    /Passkeys/,
    /Members/,
    /Roles/,
    /Sign-in history/,
  ])
  await you.click()
  await expect(you).toHaveAccessibleName('You')
  await expect(you).toHaveAccessibleDescription('holds the page on screen')
  await library.click()
  expect(await axeViolations(page, { tags: AAA })).toEqual([])

  await page.reload()
  // The heading holding the page opens again; the one opened stays open.
  await expect(you).toHaveAttribute('aria-expanded', 'true')
  await expect(library).toHaveAttribute('aria-expanded', 'true')
})

test('a persistent dialog stays through Escape, and its own button closes it', async ({ page }) => {
  await page.goto('/')
  await layout(page).getByRole('button', { name: 'Check my age' }).click()
  const dialog = page.getByRole('dialog', { name: 'Are you old enough?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  expect(await axeViolations(page, { tags: AAA })).toEqual([])
  await dialog.getByRole('button', { name: 'Yes' }).click()
  await expect(dialog).toBeHidden()
})

test('a question with more answers offers each after Cancel, and says which was chosen', async ({
  page,
}) => {
  await page.goto('/')
  await layout(page).getByRole('button', { name: 'Save over a change' }).click()
  const question = page.getByRole('alertdialog')
  await expect(question.getByRole('button')).toHaveText(['Cancel', 'Load theirs', 'Keep mine'])
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await question.getByRole('button', { name: 'Keep mine' }).click()
  await expect(layout(page).getByText('Chose “mine”.')).toBeVisible()
})

test('a toast with Undo stays until it is used, and undoes', async ({ page }) => {
  await page.goto('/')
  const take = layout(page).getByRole('button', { name: 'Take “Beloved” off the shelf' })
  await take.click()
  await expect(take).toBeDisabled()
  const undo = page.locator('.kit-toast').getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()
  await undo.click()
  await expect(take).toBeEnabled()
})

test('the viewer opens from anywhere, with the app’s own button in its bar', async ({ page }) => {
  await page.goto('/')
  await layout(page).getByRole('button', { name: 'See the floor plans' }).click()
  const viewer = page.getByRole('dialog', { name: 'The reading room, from the door' })
  await expect(viewer).toBeVisible()
  await viewer.getByRole('button', { name: 'Report it' }).click()
  await expect(page.locator('.kit-toast')).toContainText('Reported “The reading room')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

test('a table offers a choice of page size, its pages over and under the rows', async ({
  page,
}) => {
  await page.goto('/')
  const table = page.getByRole('table', { name: 'Visitors' })
  await expect(table.getByRole('row')).toHaveCount(6)
  await expect(
    page.getByRole('navigation', { name: 'Pages of Visitors', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Pages of Visitors, under the rows' }),
  ).toBeVisible()
  await layout(page).getByRole('combobox', { name: 'Rows on a page' }).click()
  await page.getByRole('option', { name: '10' }).click()
  await expect(table.getByRole('row')).toHaveCount(11)
  await expect(layout(page).getByRole('button', { name: 'Sign a visitor in' })).toBeVisible()
})

test('a see-through color says how opaque it is', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#controls').getByText('#5865f2, 80% opaque')).toBeVisible()
})

test('a trail drawn alone ends at its last crumb, each pressed over 44 px each way', async ({
  page,
}) => {
  await page.goto('/')
  const trail = page.getByRole('navigation', { name: 'Where the picture was opened from' })
  const links = trail.getByRole('link')
  await expect(links).toHaveText(['Shelves', 'Search: oak'])
  // It ends at its last crumb, as nothing follows it: one separator, between the two.
  await expect(trail).toHaveText(/^\s*Shelves\s*\/\s*Search: oak\s*$/)
  for (const link of await links.all()) {
    const box = await link.boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(44)
    expect(box?.width).toBeGreaterThanOrEqual(44)
  }
})

test('a page header drawn as a bar centers its h1, and stacks what stands at its ends over it on a phone', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByLabel('Header layout').selectOption('bar')
  const header = page.locator('.kit-page-header').first()
  const row = header.locator('.kit-page-header__row')
  // The title is centered with the help tip beside it, as one.
  const title = header.locator('.kit-page-header__heading')
  await expect(title.getByRole('heading', { level: 1, name: 'Playground' })).toBeVisible()
  const start = header.getByRole('link', { name: 'Jump to the pairs' })
  const scheme = header.getByLabel('Color scheme')

  const box = async (locator: typeof row) => {
    const found = await locator.boundingBox()
    expect(found).not.toBeNull()
    return found ?? { x: 0, y: 0, width: 0, height: 0 }
  }
  const middle = (b: { x: number; width: number }) => b.x + b.width / 2

  // Wide: start, title and actions on one line, the title at the row's middle.
  let rowBox = await box(row)
  let titleBox = await box(title)
  expect(Math.abs(middle(titleBox) - middle(rowBox))).toBeLessThanOrEqual(1)
  expect((await box(start)).x).toBeLessThan(titleBox.x)
  expect((await box(scheme)).x).toBeGreaterThan(titleBox.x + titleBox.width)

  // The rule under it is the highlight.
  const rule = await row.evaluate((el) => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--kit-highlight)'
    el.append(probe)
    const highlight = getComputedStyle(probe).color
    probe.remove()
    return { drawn: getComputedStyle(el, '::after').borderTopColor, highlight }
  })
  expect(rule.drawn).toBe(rule.highlight)

  // A phone: start and actions over the title, still centered, nothing spilling past the page.
  await page.setViewportSize({ width: 360, height: 800 })
  rowBox = await box(row)
  titleBox = await box(title)
  expect(Math.abs(middle(titleBox) - middle(rowBox))).toBeLessThanOrEqual(1)
  expect((await box(start)).y + (await box(start)).height).toBeLessThanOrEqual(titleBox.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})
