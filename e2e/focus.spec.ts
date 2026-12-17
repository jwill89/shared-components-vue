import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

// What keeps the control with focus in sight as a person tabs (WCAG 2.4.11 and 2.4.12): the
// save bar keeps room for itself at the page's foot and scrolls a control it lies over clear,
// and the toasts move to the other edge of the screen from a control they would lie over.
// jsdom lays nothing out, so only a browser shows what lies on top.

test.use({ reducedMotion: 'reduce' })

/** The playground's section that holds the save bar. */
function work(page: Page): Locator {
  return page.locator('#work')
}

/** Waits for two frames, so whatever answers a move of the focus has drawn. */
async function drawn(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}

/**
 * The control with focus, and what of it a toast or the save bar lies over: points across it,
 * each asked what the browser draws on top there.
 */
async function focusSeen(page: Page): Promise<{ name: string; hiddenBy: string; edge: string }> {
  return page.evaluate(() => {
    const focused = document.activeElement
    const edge = document.querySelector('.kit-toast-stack--bottom') ? 'bottom' : 'top'
    if (!focused || focused === document.body) {
      return { name: '', hiddenBy: '', edge }
    }
    const name = (focused.getAttribute('aria-label') ?? focused.textContent).trim().slice(0, 40)
    const box = focused.getBoundingClientRect()
    for (let across = 0; across <= 4; across += 1) {
      for (let down = 0; down <= 2; down += 1) {
        const x = box.left + 1 + ((box.width - 2) * across) / 4
        const y = box.top + 1 + ((box.height - 2) * down) / 2
        const cover = document.elementFromPoint(x, y)?.closest('.kit-toast, .kit-save-bar')
        if (cover && !cover.contains(focused)) {
          return { name, hiddenBy: cover.classList[0] ?? '', edge }
        }
      }
    }
    return { name, hiddenBy: '', edge }
  })
}

/** Presses `key` the given number of times, and says what each control focused met. */
async function tabThrough(
  page: Page,
  key: 'Tab' | 'Shift+Tab',
  steps: number,
): Promise<{ hidden: string[]; edges: string[] }> {
  const hidden: string[] = []
  const edges: string[] = []
  for (let step = 0; step < steps; step += 1) {
    await page.keyboard.press(key)
    await drawn(page)
    const seen = await focusSeen(page)
    if (seen.hiddenBy) {
      hidden.push(`${seen.name} under ${seen.hiddenBy}`)
    }
    edges.push(seen.edge)
  }
  return { hidden, edges }
}

/** The room the page keeps at its foot for a scroll to bring a control into view above. */
function paddingBelow(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom)
}

/** The room the save bar asks for: its height, and its lift from the foot twice. */
function barRoom(bar: Locator): Promise<string> {
  return bar.evaluate(
    (element) =>
      `${String(Math.ceil(element.getBoundingClientRect().height + 2 * parseFloat(getComputedStyle(element).bottom)))}px`,
  )
}

/** Scrolls the page until the middle of `control` lies at the middle of the bar held at the foot. */
async function underBar(control: Locator, bar: Locator): Promise<void> {
  const height = await bar.evaluate((element) => element.getBoundingClientRect().height)
  await control.evaluate((element, barHeight) => {
    const box = element.getBoundingClientRect()
    const lift = 16
    window.scrollBy({
      top: box.top + box.height / 2 - (innerHeight - lift - barHeight / 2),
      behavior: 'instant',
    })
  }, height)
}

/** Whether the save bar lies over any part of `control`, as the browser draws them. */
function barOver(control: Locator): Promise<boolean> {
  return control.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return [0.1, 0.5, 0.9].some((down) =>
      Boolean(
        document
          .elementFromPoint(box.left + box.width / 2, box.top + box.height * down)
          ?.closest('.kit-save-bar'),
      ),
    )
  })
}

test.describe('the save bar', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('keeps room for itself at the page’s foot while it shows, as tall as it is, and gives it back as it goes', async ({
    page,
  }) => {
    await page.goto('/#work')
    expect(await paddingBelow(page)).toBe('auto')
    const name = work(page).getByLabel('Branch name')
    await name.fill('Riverside North')
    const bar = work(page).locator('.kit-save-bar')
    await expect(bar).toContainText('You have unsaved changes.')
    const dirty = await barRoom(bar)
    expect(await paddingBelow(page)).toBe(dirty)

    // A conflict's words take two lines, and the room grows with the bar.
    await work(page).getByRole('checkbox', { name: 'Someone else changed it meanwhile' }).check()
    await name.fill('Riverside South')
    await bar.getByRole('button', { name: 'Save' }).click()
    await expect(bar).toContainText('changed somewhere else')
    const conflict = await barRoom(bar)
    expect(parseFloat(conflict)).toBeGreaterThan(parseFloat(dirty))
    await expect.poll(() => paddingBelow(page)).toBe(conflict)

    await bar.getByRole('button', { name: 'Reload' }).click()
    await expect(bar).toBeHidden()
    expect(await paddingBelow(page)).toBe('auto')
  })

  test('scrolls a control on screen under it clear as it takes focus, and leaves the page still for its own buttons', async ({
    page,
  }) => {
    await page.goto('/#work')
    await work(page).getByLabel('Branch name').fill('Riverside North')
    const bar = work(page).locator('.kit-save-bar')
    const box = work(page).getByRole('checkbox', { name: 'Someone else changed it meanwhile' })
    await underBar(box, bar)
    await drawn(page)
    expect(await barOver(box)).toBe(true)

    // Its own buttons lie in the room it keeps, and taking focus there moves nothing.
    const still = await page.evaluate(() => scrollY)
    await bar.getByRole('button', { name: 'Discard' }).focus()
    await drawn(page)
    expect(await page.evaluate(() => scrollY)).toBe(still)

    await page.keyboard.press('Shift+Tab')
    await expect(box).toBeFocused()
    await drawn(page)
    expect(await barOver(box)).toBe(false)
    const gap = await box.evaluate(
      (element, barTop) => barTop - element.getBoundingClientRect().bottom,
      await bar.evaluate((element) => element.getBoundingClientRect().top),
    )
    expect(gap).toBeGreaterThanOrEqual(15)
  })

  test('scrolls a control the browser leaves under it clear as it takes focus', async ({
    page,
  }) => {
    await page.goto('/#work')
    await work(page).getByLabel('Branch name').fill('Riverside North')
    const bar = work(page).locator('.kit-save-bar')
    const box = work(page).getByRole('checkbox', { name: 'Someone else changed it meanwhile' })
    await underBar(box, bar)
    await drawn(page)
    expect(await barOver(box)).toBe(true)

    // Chrome brings a control lying in the room into view itself, as other browsers may not:
    // focused without a scroll of the browser's, it is the kit's to clear.
    await box.evaluate((element) => {
      element.focus({ preventScroll: true })
    })
    await drawn(page)
    expect(await barOver(box)).toBe(false)
  })

  test('scrolls the field being typed in clear as it shows over it', async ({ page }) => {
    await page.goto('/#work')
    const name = work(page).getByLabel('Branch name')
    await name.focus()
    // The field near the screen's foot, where the bar will lie once there is something to say.
    await name.evaluate((element) => {
      window.scrollBy({
        top: element.getBoundingClientRect().bottom - (innerHeight - 40),
        behavior: 'instant',
      })
    })
    await page.keyboard.type(' North')
    const bar = work(page).locator('.kit-save-bar')
    await expect(bar).toContainText('You have unsaved changes.')
    await drawn(page)
    expect(await barOver(name)).toBe(false)
    await expect(name).toBeFocused()
  })
})

for (const [width, height] of [
  [390, 800],
  [1280, 720],
] as const) {
  test.describe(`at ${String(width)} px`, () => {
    test.use({ viewport: { width, height } })

    test('the toasts move off a control as it takes focus, to the foot and back', async ({
      page,
    }) => {
      await page.goto('/')
      // A toast with Undo stays until it is used, however long the walk takes.
      await page
        .locator('#layout')
        .getByRole('button', { name: 'Take “Beloved” off the shelf' })
        .click()
      await expect(page.locator('.kit-toast')).toBeVisible()
      // The walk starts from the page's first control, its skip link.
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: 'instant' })
        document.querySelector<HTMLElement>('.kit-skip-link')?.focus()
      })

      const forward = await tabThrough(page, 'Tab', 40)
      expect(forward.hidden).toEqual([])
      const back = await tabThrough(page, 'Shift+Tab', 40)
      expect(back.hidden).toEqual([])
      if (width < 768) {
        // On a phone the toasts span the screen: the page's first controls send them to the
        // foot, and a control tabbed into view there sends them back.
        const edges = forward.edges.join(' ')
        expect(edges).toMatch(/bottom.*top/)
      }
    })

    test('with the save bar and a toast both showing, tabbing through the form hides nothing', async ({
      page,
    }) => {
      await page.goto('/')
      await page
        .locator('#layout')
        .getByRole('button', { name: 'Take “Beloved” off the shelf' })
        .click()
      await expect(page.locator('.kit-toast')).toBeVisible()
      const name = work(page).getByLabel('Branch name')
      await name.fill('Riverside North')
      await expect(work(page).locator('.kit-save-bar')).toBeVisible()

      const back = await tabThrough(page, 'Shift+Tab', 15)
      expect(back.hidden).toEqual([])
      await name.focus()
      const forward = await tabThrough(page, 'Tab', 15)
      expect(forward.hidden).toEqual([])
    })
  })
}
