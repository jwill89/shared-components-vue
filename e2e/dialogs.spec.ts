import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { WCAG_22_AA, axeViolations } from '@jwill89/test-a11y'

// What jsdom can't show: a dialog as a browser runs it. Focus moves in and is held there,
// the page behind can't scroll, Escape closes it, focus goes back to what opened it, and axe
// passes with it open, in both schemes, with the AAA rules on.

const AAA = [...WCAG_22_AA, 'wcag2aaa']

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an open dialog and confirm pass axe in the ${colorScheme} scheme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')

    await page.getByRole('button', { name: 'Add a book' }).click()
    await expect(page.getByRole('dialog', { name: 'Add a book' })).toBeVisible()
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Delete the shelf' }).click()
    await expect(page.getByRole('alertdialog', { name: 'Delete this shelf?' })).toBeVisible()
    expect(await axeViolations(page, { tags: AAA })).toEqual([])
  })
}

test('a dialog sits in the middle of the screen, on whole pixels', async ({ page }) => {
  // One of the two heights leaves half a pixel over and under it, whatever its own height, and
  // one of the two widths beside it.
  for (const [width, height] of [
    [1280, 900],
    [1281, 901],
    [390, 844],
    [391, 845],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByRole('button', { name: 'Add a book' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add a book' })
    await expect(dialog).toBeVisible()

    const box = await dialog.boundingBox()
    if (!box) {
      throw new Error('the dialog has no box')
    }
    expect(Math.abs(box.x - (width - box.x - box.width))).toBeLessThanOrEqual(1)
    expect(Math.abs(box.y - (height - box.y - box.height))).toBeLessThanOrEqual(1)
    // The browser draws a box on whole pixels wherever its layout puts it, but not one a
    // transform has moved by part of a pixel, whose one-pixel edges blur over two.
    await expect(dialog).toHaveCSS('transform', 'none')
    await expect(dialog).toHaveCSS('translate', 'none')
  }
})

test('a question asked from inside a dialog opens over it, and is answered there', async ({
  page,
}) => {
  // The dialog mounts as it opens, after KitConfirmHost, as an app's page and its dialogs do.
  await page.goto('/')
  await page.getByRole('button', { name: 'Weed the shelf' }).click()
  const dialog = page.getByRole('dialog', { name: 'Weed the shelf' })
  const discard = dialog.getByRole('button', { name: 'Discard the worn copies' })
  const question = page.getByRole('alertdialog', { name: 'Discard the worn copies?' })

  // Each answer is pressed with the mouse, which a question drawn under the dialog can't take.
  await discard.click()
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(question).toBeHidden()
  await expect(dialog).toBeVisible()

  // Escape answers the question alone, and leaves the dialog open beneath it.
  await discard.click()
  await expect(question).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(dialog).toBeVisible()

  await discard.click()
  await question.getByRole('button', { name: 'Discard them' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('The worn copies were discarded.')).toBeVisible()
})

/**
 * Turns the mouse wheel over the page, and waits until the page has had the wheel and drawn
 * twice since: by then any scroll it makes has begun, however slowly the machine runs, so a page
 * that hasn't moved is one the wheel can't move. There is no event for a scroll that doesn't
 * happen, and a fixed wait would be too short on a busy runner.
 */
async function turnWheel(page: Page): Promise<void> {
  const wheeled = await page.evaluateHandle(() => ({
    done: new Promise<void>((resolve) => {
      window.addEventListener('wheel', () => resolve(), { once: true, capture: true })
    }),
  }))
  await page.mouse.wheel(0, 600)
  await wheeled.evaluate(({ done }) => done)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
}

test('a dialog holds focus, locks the page, closes on Escape and gives focus back', async ({
  page,
}) => {
  await page.goto('/')
  const scrollY = (): Promise<number> => page.evaluate(() => window.scrollY)
  // With no dialog open, the wheel moves the page by the time turnWheel returns, so a still page
  // below means the lock held, not that the scroll hadn't begun.
  await page.mouse.move(10, 300)
  await turnWheel(page)
  expect(await scrollY()).toBeGreaterThan(0)

  const opener = page.getByRole('button', { name: 'About this shelf' })
  await opener.focus()
  await page.keyboard.press('Enter')

  const dialog = page.getByRole('dialog', { name: 'About this shelf' })
  await expect(dialog).toBeVisible()
  const close = dialog.getByRole('button', { name: 'Close' })
  const copy = dialog.getByRole('button', { name: 'Copy the shelf’s link' })
  await expect(close).toBeFocused()
  // Tab goes round its two controls and never leaves it, either way.
  await page.keyboard.press('Tab')
  await expect(copy).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(copy).toBeFocused()

  // The page behind doesn't move under the wheel. (A script can still scroll it; a person can't.)
  const before = await scrollY()
  await turnWheel(page)
  expect(await scrollY()).toBe(before)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('a dialog closes on Escape from a date’s part, as from any other field', async ({ page }) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: 'Add a book' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Add a book' })
  const day = dialog.getByRole('group', { name: 'Bought on' }).getByRole('spinbutton').first()
  await day.focus()
  // An arrow is still the part's own; Escape goes on to the dialog.
  await page.keyboard.press('ArrowUp')
  await expect(day).not.toHaveText(/^(mm|dd)$/)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('a form says what is missing, waits while it saves, and closes once saved', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add a book' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add a book' })
  const field = dialog.getByLabel('Title')
  await expect(field).toBeFocused()
  // Its body scrolls up and down when it must, never sideways.
  const sideways = await dialog
    .locator('.kit-dialog__body')
    .evaluate((body) => body.scrollWidth - body.clientWidth)
  expect(sideways).toBe(0)

  await field.press('Enter')
  await expect(dialog.getByText('A book needs a title.')).toBeVisible()
  await expect(field).toHaveAttribute('aria-invalid', 'true')

  await field.fill('The Dispossessed')
  await field.press('Enter')
  await expect(dialog.getByRole('button', { name: 'Add the book' })).toHaveAttribute(
    'aria-busy',
    'true',
  )
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Added “The Dispossessed”.')).toBeVisible()
})

test('a form keeps what was typed when the page behind it is pressed', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add a book' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add a book' })
  await dialog.getByLabel('Title').fill('Half typed')
  await page.mouse.click(5, 5)
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Title')).toHaveValue('Half typed')
})

test('confirm() starts on Cancel and resolves to the answer', async ({ page }) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: 'Delete the shelf' })
  await opener.click()
  const question = page.getByRole('alertdialog', { name: 'Delete this shelf?' })
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()

  // A press outside an alert does nothing.
  await page.mouse.click(5, 5)
  await expect(question).toBeVisible()

  await page.keyboard.press('Enter')
  await expect(question).toBeHidden()
  await expect(page.getByText('The shelf was kept.')).toBeVisible()
  await expect(opener).toBeFocused()

  await opener.click()
  await question.getByRole('button', { name: 'Delete the shelf' }).click()
  await expect(page.getByText('The shelf was deleted.')).toBeVisible()
})

test('a confirm dialog stays while its action runs', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Empty the bin' }).click()
  const question = page.getByRole('alertdialog', { name: 'Empty the bin?' })
  await question.getByRole('button', { name: 'Empty it' }).click()
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(question).toBeVisible()
  await expect(question).toBeHidden()
  await expect(page.getByText('The bin was emptied.')).toBeVisible()
})

test('a drawer closes as one of its links is followed, and focus goes where the page puts it', async ({
  page,
}) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: 'Show the pages' })
  const drawer = page.getByRole('dialog', { name: 'Pages' })
  const follow = async (moveFocus: boolean): Promise<void> => {
    await opener.click()
    await expect(drawer).toBeVisible()
    // A router's link cancels the browser's own move and makes its own; an app may then move
    // focus to the new page's content, as its router's afterEach does.
    await page.evaluate((moves) => {
      const main = document.getElementById('main-content')
      main?.setAttribute('tabindex', '-1')
      const link = [...document.querySelectorAll('[role="dialog"] a')].find(
        (a) => a.textContent.trim() === 'Fields',
      )
      link?.addEventListener(
        'click',
        (event) => {
          event.preventDefault()
          history.pushState({}, '', '#fields')
          if (moves) {
            setTimeout(() => main?.focus())
          }
        },
        { once: true },
      )
    }, moveFocus)
    await drawer.getByRole('link', { name: 'Fields' }).focus()
    await page.keyboard.press('Enter')
    await expect(drawer).toBeHidden()
  }

  // Held in the open drawer, the page's move was pulled back in, and given to the opener.
  await follow(true)
  await expect(page.locator('#main-content')).toBeFocused()
  // With no move of the page's, focus goes back to the opener, as after Close.
  await follow(false)
  await expect(opener).toBeFocused()
})
