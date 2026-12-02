import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import KitButton from '../components/KitButton.vue'
import KitLightbox from '../components/KitLightbox.vue'
import KitLightboxHost from '../components/KitLightboxHost.vue'
import { lightbox, openLightbox } from '../composables/useLightbox'
import type { KitLightboxImage } from '../components/lightbox'
import { soon } from '../../shared/test/web/wait.js'
import { axeFindings, kept, unmountKept } from './helpers'

afterEach(unmountKept)

const shelf: KitLightboxImage[] = [
  { src: '/a.jpg', alt: 'The oak shelf by the window', caption: 'Spring', href: '/a-full.jpg' },
  {
    src: '/b.jpg',
    alt: 'The paperbacks, two deep',
    sources: [{ srcset: '/b.avif', type: 'image/avif' }],
  },
  { src: '/c.jpg', alt: 'The atlas on its side' },
]

/** A page with a button that opens the viewer, its open state and image kept. */
function page(images = shelf) {
  const open = ref(false)
  const index = ref(0)
  kept(
    mount(
      defineComponent({
        setup: () => () => [
          h(KitButton, { onClick: () => (open.value = true) }, () => 'Look closer'),
          h(KitLightbox, {
            images,
            open: open.value,
            'onUpdate:open': (next: boolean) => {
              open.value = next
            },
            index: index.value,
            'onUpdate:index': (next: number) => {
              index.value = next
            },
          }),
        ],
      }),
      { attachTo: document.body },
    ),
  )
  return { open, index }
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(
    (candidate) => (candidate.getAttribute('aria-label') ?? candidate.textContent.trim()) === name,
  )
  if (!found) {
    throw new Error(`No "${name}" button.`)
  }
  return found
}

function viewer(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[role="dialog"]')
  if (!found) {
    throw new Error('No viewer is open.')
  }
  return found
}

function shown(): string | null | undefined {
  return viewer().querySelector('img')?.getAttribute('src')
}

async function openOn(): Promise<ReturnType<typeof page>> {
  const state = page()
  const opener = button('Look closer')
  opener.focus()
  opener.click()
  await flushPromises()
  await nextTick()
  return state
}

describe('KitLightbox', () => {
  it('opens as a modal named by the image, on its Close button, with nothing axe finds', async () => {
    await openOn()
    const panel = viewer()
    expect(panel.getAttribute('aria-modal')).toBe('true')
    const title = document.getElementById(panel.getAttribute('aria-labelledby') ?? '')
    expect(title?.textContent).toBe('The oak shelf by the window')
    expect(panel.hasAttribute('aria-describedby')).toBe(false)
    expect(document.activeElement).toBe(button('Close'))
    expect(panel.textContent).toContain('Spring')
    expect(panel.textContent).toContain('1 of 3')
    const original = panel.querySelector('a')
    expect(original?.getAttribute('href')).toBe('/a-full.jpg')
    expect(original?.getAttribute('target')).toBe('_blank')
    expect(await axeFindings(document.body)).toEqual([])
  })

  it('moves through the images by its buttons and the arrow keys, round at either end', async () => {
    const { index } = await openOn()
    button('Next image').click()
    await nextTick()
    expect(index.value).toBe(1)
    expect(shown()).toBe('/b.jpg')
    expect(viewer().querySelector('source')?.getAttribute('srcset')).toBe('/b.avif')
    // Each image is read out as it shows.
    await soon(() => {
      expect(viewer().querySelector('.kit-announcer')?.textContent).toContain(
        'The paperbacks, two deep, 2 of 3',
      )
    })

    button('Previous image').click()
    await nextTick()
    viewer().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await nextTick()
    expect(index.value).toBe(2)
    viewer().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(index.value).toBe(0)
  })

  it('shows an image at its own size, to scroll round, where the arrow keys scroll it', async () => {
    const { index } = await openOn()
    const fullSize = button('Full size')
    expect(fullSize.getAttribute('aria-pressed')).toBe('false')
    fullSize.click()
    await nextTick()
    expect(fullSize.getAttribute('aria-pressed')).toBe('true')
    const stage = viewer().querySelector('.kit-lightbox__stage')
    expect(stage?.getAttribute('tabindex')).toBe('0')
    expect(stage?.getAttribute('aria-label')).toBe('The oak shelf by the window')
    viewer().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(index.value).toBe(0)
    expect(await axeFindings(document.body)).toEqual([])
  })

  it('closes on a press beside the image, not on the image, and gives focus back', async () => {
    const { open } = await openOn()
    viewer().querySelector('img')?.click()
    await flushPromises()
    expect(open.value).toBe(true)
    viewer().querySelector<HTMLElement>('.kit-lightbox__stage')?.click()
    await flushPromises()
    expect(open.value).toBe(false)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe(button('Look closer'))
  })

  it('closes on Escape', async () => {
    const { open } = await openOn()
    viewer().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(open.value).toBe(false)
  })

  it('has no way to move, nor a place, with one image', async () => {
    page([{ src: '/a.jpg', alt: 'The oak shelf by the window' }])
    button('Look closer').click()
    await flushPromises()
    expect(viewer().querySelectorAll('.kit-lightbox__step')).toHaveLength(0)
    expect(viewer().textContent).not.toContain('1 of 1')
    expect(viewer().querySelector('a')).toBeNull()
  })

  it('moves to the next image by a swipe on a touch screen, and closes for none of it', async () => {
    const { open, index } = await openOn()
    const stage = viewer().querySelector<HTMLElement>('.kit-lightbox__stage')
    const touch = (type: string, x: number): void => {
      stage?.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: 200, pointerType: 'touch', bubbles: true }),
      )
    }
    touch('pointerdown', 300)
    touch('pointermove', 200)
    touch('pointerup', 120)
    stage?.click()
    await flushPromises()
    expect(index.value).toBe(1)
    expect(open.value).toBe(true)
    // A short one is a tap, which moves nothing.
    touch('pointerdown', 300)
    touch('pointerup', 290)
    await flushPromises()
    expect(index.value).toBe(1)
  })

  it('pans an image at full size by dragging, which never closes the viewer', async () => {
    const { open } = await openOn()
    button('Full size').click()
    await nextTick()
    const stage = viewer().querySelector<HTMLElement>('.kit-lightbox__stage')
    if (!stage) {
      throw new Error('No stage.')
    }
    stage.setPointerCapture = () => undefined
    const mouse = (type: string, x: number, y: number): void => {
      stage.dispatchEvent(
        new PointerEvent(type, {
          clientX: x,
          clientY: y,
          button: 0,
          pointerType: 'mouse',
          bubbles: true,
        }),
      )
    }
    stage.scrollLeft = 100
    stage.scrollTop = 100
    mouse('pointerdown', 200, 200)
    mouse('pointermove', 150, 170)
    mouse('pointerup', 150, 170)
    stage.click()
    await flushPromises()
    expect([stage.scrollLeft, stage.scrollTop]).toEqual([150, 130])
    expect(open.value).toBe(true)
  })

  it('draws an image turned, and its fallback once its own file fails, never trying it again', async () => {
    const deck: KitLightboxImage[] = [
      {
        src: '/tower.webp',
        alt: 'The Tower, reversed',
        sources: [{ srcset: '/tower.avif', type: 'image/avif' }],
        fallback: '/tower.png',
        turned: true,
      },
      { src: '/star.webp', alt: 'The Star' },
    ]
    page(deck)
    button('Look closer').click()
    await flushPromises()
    const image = () => viewer().querySelector('img')
    expect(image()?.classList).toContain('kit-lightbox__image--turned')
    image()?.dispatchEvent(new Event('error'))
    await nextTick()
    expect(shown()).toBe('/tower.png')
    expect(viewer().querySelector('source')).toBeNull()
    expect(image()?.classList).toContain('kit-lightbox__image--turned')

    button('Next image').click()
    await nextTick()
    expect(shown()).toBe('/star.webp')
    expect(image()?.classList).not.toContain('kit-lightbox__image--turned')
    // An image with no fallback keeps its own file when it fails.
    image()?.dispatchEvent(new Event('error'))
    await nextTick()
    expect(shown()).toBe('/star.webp')

    button('Previous image').click()
    await nextTick()
    expect(shown()).toBe('/tower.png')
    expect(await axeFindings(document.body)).toEqual([])
  })

  it('puts the app’s own buttons in its bar, given the image on screen', async () => {
    kept(
      mount(KitLightbox, {
        props: { images: shelf, open: true, index: 1 },
        slots: {
          actions: ({ image, index }: { image: KitLightboxImage; index: number }) =>
            h(KitButton, null, () => `Report ${String(index + 1)}: ${image.alt}`),
        },
        attachTo: document.body,
      }),
    )
    await flushPromises()
    expect(button('Report 2: The paperbacks, two deep')).toBeDefined()
  })
})

/**
 * jsdom lays nothing out, so the image is given the size a browser would draw it at, 400 by 300
 * pixels with its center at (200, 150), the stage's corner being the screen's.
 */
function laidOut(): { stage: HTMLElement; image: HTMLImageElement } {
  const stage = viewer().querySelector<HTMLElement>('.kit-lightbox__stage')
  const image = viewer().querySelector('img')
  if (!stage || !image) {
    throw new Error('No image on the stage.')
  }
  Object.defineProperty(image, 'offsetWidth', { configurable: true, value: 400 })
  Object.defineProperty(image, 'offsetHeight', { configurable: true, value: 300 })
  return { stage, image }
}

/** A finger on the screen: the first of a touch is the primary pointer, as a browser marks it. */
function finger(target: Element, type: string, id: number, x: number, y: number): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      pointerId: id,
      isPrimary: id === 1,
      clientX: x,
      clientY: y,
      pointerType: 'touch',
      bubbles: true,
    }),
  )
}

/** Two fingers 100 pixels apart either side of the image's center, spread to 200 and moved right. */
function pinchOut(stage: HTMLElement): void {
  finger(stage, 'pointerdown', 1, 150, 150)
  finger(stage, 'pointerdown', 2, 250, 150)
  finger(stage, 'pointermove', 2, 350, 150)
  finger(stage, 'pointerup', 2, 350, 150)
  finger(stage, 'pointerup', 1, 150, 150)
}

describe('KitLightbox zoom', () => {
  it('zooms the image itself by a pinch, about the point between the fingers', async () => {
    const { open, index } = await openOn()
    const { stage, image } = laidOut()
    pinchOut(stage)
    await nextTick()
    // Twice as far apart, so twice the size; and the image's center, under the fingers' middle
    // as they began, has moved with it, 50 pixels right (a move of none down is left unwritten,
    // as a browser writes it).
    expect(image.style.scale).toBe('2')
    expect(image.style.translate).toBe('50px')
    expect(stage.classList).toContain('kit-lightbox__stage--zoomed')
    // A pinch is no swipe, and the click it ends in closes nothing.
    stage.click()
    await flushPromises()
    expect(open.value).toBe(true)
    expect(index.value).toBe(0)
  })

  it('goes on from the two fingers left when one of three lifts', async () => {
    await openOn()
    const { stage, image } = laidOut()
    finger(stage, 'pointerdown', 1, 150, 150)
    finger(stage, 'pointerdown', 2, 250, 150)
    finger(stage, 'pointerdown', 3, 650, 150)
    finger(stage, 'pointerup', 1, 150, 150)
    finger(stage, 'pointermove', 3, 650, 150)
    await nextTick()
    // The two left are four times as far apart as the two that began, and have not moved.
    expect(image.style.scale).toBe('')
  })

  it('pans a zoomed image under one finger as far as its edges reach, and swipes to none', async () => {
    const { index } = await openOn()
    const { stage, image } = laidOut()
    pinchOut(stage)
    finger(stage, 'pointerdown', 1, 300, 150)
    finger(stage, 'pointermove', 1, 600, 150)
    finger(stage, 'pointerup', 1, 600, 150)
    await nextTick()
    // At twice its size, a 400-pixel image's edge is 200 pixels past where it was.
    expect(image.style.translate).toBe('200px')
    expect(index.value).toBe(0)
  })

  it('zooms in at a double tap on the image, and back out at another; one tap does nothing', async () => {
    await openOn()
    const { image } = laidOut()
    const tap = (): void => {
      finger(image, 'pointerdown', 1, 100, 100)
      finger(image, 'pointerup', 1, 100, 100)
    }
    tap()
    await nextTick()
    expect(image.style.scale).toBe('')
    tap()
    await nextTick()
    // Two and a half times, the point tapped held where it was.
    expect(image.style.scale).toBe('2.5')
    expect(image.style.translate).toBe('150px 75px')
    expect(image.classList).toContain('kit-lightbox__image--gliding')
    tap()
    tap()
    await nextTick()
    expect(image.style.scale).toBe('')
  })

  it('zooms by a double click as a double tap does, and never by the dblclick after one', async () => {
    await openOn()
    const { image } = laidOut()
    const click = (): void => {
      for (const type of ['pointerdown', 'pointerup']) {
        image.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            isPrimary: true,
            button: 0,
            clientX: 200,
            clientY: 150,
            pointerType: 'mouse',
            bubbles: true,
          }),
        )
      }
    }
    click()
    click()
    await nextTick()
    expect(image.style.scale).toBe('2.5')
    expect(image.style.translate).toBe('0px')
    // A browser fires a dblclick after a double tap too: taking it would zoom straight back.
    image.dispatchEvent(new MouseEvent('dblclick', { clientX: 200, clientY: 150, bubbles: true }))
    await nextTick()
    expect(image.style.scale).toBe('2.5')
    click()
    click()
    await nextTick()
    expect(image.style.scale).toBe('')
  })

  it('zooms by a trackpad’s pinch, a wheel turned with Ctrl held, and leaves a plain wheel alone', async () => {
    await openOn()
    const { stage, image } = laidOut()
    const wheel = (ctrlKey: boolean): WheelEvent => {
      const event = new WheelEvent('wheel', {
        ctrlKey,
        deltaY: -50,
        clientX: 200,
        clientY: 150,
        bubbles: true,
        cancelable: true,
      })
      stage.dispatchEvent(event)
      return event
    }
    expect(wheel(false).defaultPrevented).toBe(false)
    await nextTick()
    expect(image.style.scale).toBe('')
    expect(wheel(true).defaultPrevented).toBe(true)
    await nextTick()
    expect(Number(image.style.scale)).toBeCloseTo(Math.exp(0.5))
  })

  it('starts every image, and Full size, at the fitted size', async () => {
    await openOn()
    const { stage } = laidOut()
    pinchOut(stage)
    button('Next image').click()
    await nextTick()
    const next = laidOut()
    expect(next.image.style.scale).toBe('')
    expect(next.stage.classList).not.toContain('kit-lightbox__stage--zoomed')
    pinchOut(next.stage)
    await nextTick()
    expect(next.image.style.scale).toBe('2')
    button('Full size').click()
    await nextTick()
    expect(next.image.style.scale).toBe('')
    // At its own size a pinch is the browser's: the stage scrolls the image.
    pinchOut(next.stage)
    await nextTick()
    expect(next.image.style.scale).toBe('')
  })
})

describe('openLightbox()', () => {
  it('opens the app’s one viewer at the image asked for, through its host', async () => {
    kept(mount(KitLightboxHost, { attachTo: document.body }))
    await nextTick()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    openLightbox(shelf, 2)
    await flushPromises()
    expect(shown()).toBe('/c.jpg')
    button('Close').click()
    await flushPromises()
    expect(lightbox.open).toBe(false)
    openLightbox([])
    expect(lightbox.open).toBe(false)
  })
})
