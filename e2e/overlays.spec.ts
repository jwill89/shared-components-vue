import { expect, test } from './fixtures'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'

// What jsdom can't show: the tooltip, the loading cover, the lightbox and the tag input as a
// browser runs them. A tooltip opens on hover and on focus; a cover makes its content truly out
// of reach and gives focus back after; the lightbox fits the screen, moves by the arrow keys,
// gives focus back on Escape, draws a reversed card turned and a missing file's fallback, and
// zooms its picture under a real two-finger pinch rather than the page; and each passes axe, in
// both schemes, with the AAA rules on.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

test.use({ reducedMotion: 'reduce' })

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an open tooltip and lightbox pass axe in the ${colorScheme} scheme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')

    await page.getByRole('button', { name: 'Copy the link' }).hover()
    await expect(page.getByRole('tooltip')).toHaveText('Copies the link to this shelf')
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'The oak shelf by the window' }).click()
    await expect(page.getByRole('dialog', { name: 'The oak shelf by the window' })).toBeVisible()
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
  })
}

test('a tooltip opens on focus too, and describes its control', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Open the shelf' })
  const tooltip = page.getByRole('tooltip')
  // Reka closes a tooltip whenever the page scrolls, and a page still settling can scroll just
  // after the focus (CI's runner did, now and then), so the focus is tried again until its note
  // shows. A person tabs to a control they can see, so it is brought into view first.
  await button.scrollIntoViewIfNeeded()
  await expect(async () => {
    await button.blur()
    await button.focus()
    await expect(tooltip).toHaveText('Opens the shelf on a page of its own', { timeout: 1000 })
  }).toPass({ timeout: 5000 })
  await expect(button).toHaveAccessibleDescription('Opens the shelf on a page of its own')
  await page.keyboard.press('Escape')
  await expect(tooltip).toBeHidden()
})

test('a loading cover puts its content out of reach, then gives focus back', async ({ page }) => {
  await page.goto('/')
  const save = page.getByRole('button', { name: 'Save the shelf' })
  await save.click()
  await expect(page.getByRole('status').filter({ hasText: 'Saving the shelf…' })).toBeVisible()
  // Inert: the field under the cover can be neither focused nor pressed.
  const name = page.getByLabel('Shelf name')
  await name.focus()
  await expect(name).not.toBeFocused()
  await expect(save).not.toBeFocused()

  await expect(page.getByRole('status').filter({ hasText: 'Saving the shelf…' })).toBeHidden()
  await expect(save).toBeFocused()
})

test('the lightbox fits the screen, moves by the arrow keys, and gives focus back', async ({
  page,
}) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: 'The paperbacks, two deep' })
  await opener.click()
  const viewer = page.getByRole('dialog', { name: 'The paperbacks, two deep' })
  await expect(viewer).toBeVisible()
  await expect(viewer.getByRole('button', { name: 'Close' })).toBeFocused()

  // The picture is held inside the screen, above the bar.
  const fits = await viewer.locator('img').evaluate((image) => {
    const box = image.getBoundingClientRect()
    return box.top >= 0 && box.bottom <= window.innerHeight && box.right <= window.innerWidth
  })
  expect(fits).toBe(true)

  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: 'The atlas on its side' })).toBeVisible()
  // Matched whole, since the announcement of the picture ends in its place too.
  await expect(page.getByText('3 of 3', { exact: true })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: 'The oak shelf by the window' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(opener).toBeFocused()
})

test('a reversed card is drawn turned until shown upright, and a missing file shows its fallback', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Look at the reading' }).click()
  const viewer = page.getByRole('dialog', { name: 'The compass rose, reversed' })
  await expect(viewer).toBeVisible()
  const turn = (): Promise<string> =>
    viewer.locator('img').evaluate((image) => getComputedStyle(image).rotate)
  expect(await turn()).toBe('180deg')
  const upright = viewer.getByRole('button', { name: 'Show upright' })
  await upright.click()
  await expect(upright).toHaveAttribute('aria-pressed', 'true')
  expect(await turn()).toBe('none')
  expect(await axeViolations(page, { tags: AAA })).toEqual([])

  await page.keyboard.press('ArrowRight')
  const chart = page.getByRole('dialog', { name: 'The tide chart' }).locator('img')
  await expect(chart).toHaveAttribute('src', /^data:image\/svg\+xml/)
  expect(await chart.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('a pinch zooms the picture, not the page, and a double tap brings it back', async ({
    page,
    browserName,
  }) => {
    // Two fingers at once go through Chromium's own touch input; Playwright's taps are one.
    test.skip(browserName !== 'chromium', 'Two touches at once need Chromium’s DevTools protocol.')
    await page.goto('/')
    await page.getByRole('button', { name: 'The paperbacks, two deep' }).click()
    const viewer = page.getByRole('dialog', { name: 'The paperbacks, two deep' })
    const image = viewer.locator('img')
    await expect(image).toBeVisible()
    const before = await image.boundingBox()
    if (!before) {
      throw new Error('The picture has no box.')
    }
    const [x, y] = [before.x + before.width / 2, before.y + before.height / 2]
    const fingers = (apart: number) => [
      { x: x - apart / 2, y, id: 1 },
      { x: x + apart / 2, y, id: 2 },
    ]
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(60) })
    for (const apart of [90, 120, 150, 180]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(apart) })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

    // Three times as far apart: the picture is drawn three times as wide, about the same center,
    // and the page itself is not zoomed, nor the viewer closed.
    const after = await image.boundingBox()
    expect(after?.width).toBeCloseTo(before.width * 3, 0)
    expect((after?.x ?? 0) + (after?.width ?? 0) / 2).toBeCloseTo(x, 0)
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
    await expect(viewer).toBeVisible()

    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
    await expect
      .poll(async () => Math.round((await image.boundingBox())?.width ?? 0))
      .toBe(Math.round(before.width))
    await expect(viewer).toBeVisible()
  })
})

test('with a mouse, a double click zooms the picture and back, and no press on it closes the viewer', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'The paperbacks, two deep' }).click()
  const viewer = page.getByRole('dialog', { name: 'The paperbacks, two deep' })
  const image = viewer.locator('img')
  const box = async () => {
    const found = await image.boundingBox()
    if (!found) {
      throw new Error('The picture has no box.')
    }
    return found
  }
  const before = await box()
  const [x, y] = [before.x + before.width / 2, before.y + before.height / 2]
  const width = async (): Promise<number> => Math.round((await box()).width)

  await page.mouse.dblclick(x, y)
  await expect.poll(width).toBe(Math.round(before.width * 2.5))

  // A drag pans it.
  const { x: left } = await box()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 4 })
  await page.mouse.up()
  expect((await box()).x).toBeCloseTo(left + 60, 0)
  await expect(viewer).toBeVisible()

  // A double click brings it back, the first press of it closing nothing.
  await page.mouse.dblclick(x, y)
  await expect.poll(width).toBe(Math.round(before.width))
  await expect(viewer).toBeVisible()

  // A trackpad's pinch, a wheel turned with Ctrl held, zooms it and leaves the page alone.
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -50)
  await page.keyboard.up('Control')
  await expect.poll(width).toBeGreaterThan(Math.round(before.width * 1.4))
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
  await page.mouse.dblclick(x, y)
  await expect.poll(width).toBe(Math.round(before.width))

  // While it is zoomed, Next still moves to the next picture.
  await page.mouse.dblclick(x, y)
  await expect.poll(width).toBe(Math.round(before.width * 2.5))
  await viewer.getByRole('button', { name: 'Next image' }).click()
  await expect(page.getByRole('dialog', { name: 'The atlas on its side' })).toBeVisible()
})

test('a press on a picture at full size closes nothing', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'The paperbacks, two deep' }).click()
  const viewer = page.getByRole('dialog', { name: 'The paperbacks, two deep' })
  await viewer.getByRole('button', { name: 'Full size' }).click()
  await viewer.locator('img').click()
  await expect(viewer).toBeVisible()
  await viewer.getByRole('button', { name: 'Next image' }).click()
  await expect(page.getByRole('dialog', { name: 'The atlas on its side' })).toBeVisible()
})

test('a tag input adds what is typed, offers its suggestions, and removes by its chips', async ({
  page,
}) => {
  await page.goto('/')
  const box = page.getByRole('textbox', { name: 'Tags', exact: true })
  const field = page.locator('.kit-tag-input').filter({ has: box })
  const chips = field.locator('.kit-chip__label')
  await expect(chips).toHaveText(['fiction', 'signed'])

  await box.fill('Rare, Gift')
  await box.press('Enter')
  await expect(chips).toHaveText(['fiction', 'signed', 'rare', 'gift'])

  await field.getByRole('button', { name: 'Add poetry' }).click()
  await expect(chips).toHaveText(['fiction', 'signed', 'rare', 'gift', 'poetry'])
  await expect(box).toBeFocused()
  // Five is its most: it offers nothing more.
  await expect(field.getByRole('group', { name: 'Suggestions' })).toBeHidden()

  await field.getByRole('button', { name: 'Remove signed' }).click()
  await expect(chips).toHaveText(['fiction', 'rare', 'gift', 'poetry'])
})

test('a tag input takes a suggestion pressed or reached by key over the letters typed toward it', async ({
  page,
}) => {
  await page.goto('/')
  const box = page.getByRole('textbox', { name: 'Tags', exact: true })
  const field = page.locator('.kit-tag-input').filter({ has: box })
  const chips = field.locator('.kit-chip__label')

  await box.fill('his')
  await field.getByRole('button', { name: 'Add history' }).click()
  await expect(chips).toHaveText(['fiction', 'signed', 'history'])
  await expect(box).toHaveValue('')
  await expect(box).toBeFocused()

  // By key, past the chips' Remove buttons to the suggestion, what was typed stays typed.
  await box.fill('fav')
  const add = field.getByRole('button', { name: 'Add favorite' })
  for (let i = 0; i < 6 && !(await add.evaluate((b) => b === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(add).toBeFocused()
  await expect(box).toHaveValue('fav')
  await page.keyboard.press('Enter')
  await expect(chips).toHaveText(['fiction', 'signed', 'history', 'favorite'])

  // Leaving the field adds what was typed.
  await box.fill('Rare')
  await page.getByRole('heading', { name: 'KitTagInput' }).click()
  await expect(chips).toHaveText(['fiction', 'signed', 'history', 'favorite', 'rare'])
})
