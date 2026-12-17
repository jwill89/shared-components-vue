import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import KitToastHost from '../components/KitToastHost.vue'
import {
  dismissAllToasts,
  onToast,
  setToastDurations,
  showToast,
  toastManager,
  useToast,
} from '../composables/useToast'
import { soon } from '../../shared/test/web/wait.js'
import { axeFindings, framesDrawn, kept, layOut, sizesReported, unmountKept } from './helpers'
import type { KitSizeWatcher } from './helpers'

afterEach(() => {
  unmountKept()
  vi.useRealTimers()
})

async function settle(): Promise<void> {
  await flushPromises()
  await nextTick()
}

/** The toasts on screen, by their own class, newest first as Reka lists them. */
function toasts(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.kit-toast')]
}

describe('useToast', () => {
  it('raises each tone for its own while, an error or a warning announced at once', () => {
    // Stubbed, so nothing waits in the manager for the next spec's host to show.
    const add = vi.spyOn(toastManager, 'add').mockReturnValue('toast-id')
    const toast = useToast()
    toast.success('Saved')
    toast.error('That didn’t save', 'The shelf is gone.')
    toast.warning('Nearly full', 'Two places left on the shelf.')
    toast.info('Heads up')
    expect(add.mock.calls.map(([options]) => options)).toEqual([
      {
        title: 'Saved',
        description: undefined,
        status: 'success',
        type: 'background',
        duration: 4000,
      },
      {
        title: 'That didn’t save',
        description: 'The shelf is gone.',
        status: 'error',
        type: 'foreground',
        duration: 8000,
      },
      {
        title: 'Nearly full',
        description: 'Two places left on the shelf.',
        status: 'warning',
        type: 'foreground',
        duration: 8000,
      },
      {
        title: 'Heads up',
        description: undefined,
        status: 'info',
        type: 'background',
        duration: 6000,
      },
    ])
    expect(showToast('info', 'Again')).toBe('toast-id')
  })

  it('hands each toast raised to a listener, until it stops listening', () => {
    vi.spyOn(toastManager, 'add').mockReturnValueOnce('toast-a').mockReturnValueOnce('toast-b')
    const heard: unknown[] = []
    const stop = onToast((toast) => heard.push(toast))
    const toast = useToast()
    toast.error('That didn’t save', 'The shelf is gone.')
    stop()
    toast.success('Saved')
    expect(heard).toEqual([
      { id: 'toast-a', tone: 'error', title: 'That didn’t save', detail: 'The shelf is gone.' },
    ])
  })

  it('takes back every toast still up, for a spec to start clean', () => {
    vi.spyOn(toastManager, 'add').mockReturnValueOnce('toast-a').mockReturnValueOnce('toast-b')
    const close = vi.spyOn(toastManager, 'close').mockReturnValue(undefined)
    // The earlier specs' toasts are still counted as up, as a previous test's would be in an app.
    dismissAllToasts()
    close.mockClear()
    const toast = useToast()
    toast.info('One')
    toast.info('Two')
    toast.dismiss('toast-a')
    dismissAllToasts()
    expect(close.mock.calls).toEqual([['toast-a'], ['toast-b']])
    dismissAllToasts()
    expect(close).toHaveBeenCalledTimes(2)
  })

  it('takes a toast back by its id', () => {
    const close = vi.spyOn(toastManager, 'close').mockReturnValue(undefined)
    useToast().dismiss('toast-1')
    expect(close).toHaveBeenCalledWith('toast-1')
  })
})

describe('KitToastHost', () => {
  it('shows each toast with its words and tone, with nothing axe finds', async () => {
    kept(mount(KitToastHost, { attachTo: document.body }))
    const toast = useToast()
    toast.success('Saved the shelf')
    toast.error('That didn’t save', 'The shelf is gone.')
    await settle()

    const shown = toasts()
    expect(shown).toHaveLength(2)
    const failed = shown.find((element) => element.classList.contains('kit-toast--error'))
    expect(failed?.querySelector('.kit-toast__title')?.textContent).toBe('That didn’t save')
    expect(failed?.querySelector('.kit-toast__detail')?.textContent).toBe('The shelf is gone.')
    const saved = shown.find((element) => element.classList.contains('kit-toast--success'))
    expect(saved?.querySelector('.kit-toast__detail')).toBeNull()
    // With no icon from the app, the kit draws each tone's own shape, hidden from screen readers.
    expect(saved?.querySelector('.kit-toast__icon')?.getAttribute('aria-hidden')).toBe('true')
    expect(saved?.querySelector('svg[data-tone="success"]')).not.toBeNull()
    expect(failed?.querySelector('svg[data-tone="error"]')).not.toBeNull()
    expect(await axeFindings(document.body)).toEqual([])
  })

  it('shows a toast raised before it mounted, once it does', async () => {
    useToast().info('Raised early')
    kept(mount(KitToastHost, { attachTo: document.body }))
    await settle()
    expect(toasts().map((element) => element.textContent)).toContain('Raised early')
  })

  it('draws each tone’s icon from the app’s own icon set', async () => {
    kept(
      mount(KitToastHost, {
        slots: { icon: ({ tone }: { tone: string }) => h('svg', { 'data-icon': tone }) },
        attachTo: document.body,
      }),
    )
    const toast = useToast()
    toast.warning('Nearly full')
    toast.info('Heads up')
    toastManager.add({ title: 'From elsewhere', type: 'foreground' })
    await settle()
    const icons = toasts().map((element) =>
      element.querySelector('.kit-toast__icon svg')?.getAttribute('data-icon'),
    )
    expect(icons.sort()).toEqual(['info', 'info', 'warning'])
    expect(
      toasts().filter((element) => element.classList.contains('kit-toast--info')),
    ).toHaveLength(2)
  })

  it('leaves each toast to Reka’s own announcer, an error at once and the rest politely', async () => {
    // Reka reads a toast itself as of 2.12, where 2.11 hid its announcer. The day this fails,
    // Reka's is silent again, and the kit must read every toast itself once more.
    kept(mount(KitToastHost, { attachTo: document.body }))
    const reka = (words: string): Promise<HTMLElement> =>
      soon(() => {
        // Reka adds its announcer a couple of frames after the toast.
        const found = [...document.querySelectorAll<HTMLElement>('[role="alert"]')].find(
          (element) => !element.closest('.kit-announcer') && element.textContent.includes(words),
        )
        if (!found) {
          throw new Error(`Nothing reads “${words}” yet.`)
        }
        return found
      })
    useToast().success('Saved the shelf')
    await settle()
    const saved = await reka('Saved the shelf')
    expect(saved.getAttribute('aria-live')).toBe('polite')
    expect(saved.closest('[aria-hidden="true"]')).toBeNull()

    useToast().error('That didn’t save', 'The shelf is gone.')
    await settle()
    const failed = await reka('The shelf is gone.')
    expect(failed.getAttribute('aria-live')).toBe('assertive')
    expect(failed.textContent).toContain('That didn’t save')

    // The kit's own regions stay quiet on the page, so no toast is read twice.
    expect(
      [...document.querySelectorAll('.kit-announcer [aria-live]')].map((live) => live.textContent),
    ).toEqual(['', ''])
  })

  it('keeps a toast with an action until it is used, which does it and closes the toast', async () => {
    kept(mount(KitToastHost, { attachTo: document.body }))
    const undo = vi.fn()
    const add = vi.spyOn(toastManager, 'add')
    const heard: string[] = []
    const stop = onToast((toast) => heard.push(toast.action ?? ''))
    useToast().success('Removed “Emma”', undefined, { action: { label: 'Undo', onClick: undo } })
    stop()
    expect(heard).toEqual(['Undo'])
    expect(add.mock.calls[0]?.[0].duration).toBe(Infinity)
    expect(add.mock.calls[0]?.[0].actionProps?.altText).toBe(
      'Undo is in the notifications, which F8 takes you to.',
    )
    await settle()
    const action = [...(toasts()[0]?.querySelectorAll('button') ?? [])].find(
      (button) => button.textContent.trim() === 'Undo',
    )
    expect(action).toBeDefined()
    expect(await axeFindings(document.body)).toEqual([])
    action?.click()
    await settle()
    expect(undo).toHaveBeenCalledOnce()
    expect(toasts().every((element) => element.dataset.state === 'closed')).toBe(true)
  })

  it('stays as long as the app asks, for one toast or for every one of a tone', () => {
    const add = vi.spyOn(toastManager, 'add').mockReturnValue('toast-id')
    useToast().info('Copied', undefined, { duration: 3000 })
    setToastDurations({ success: 6000 })
    useToast().success('Saved')
    setToastDurations({ success: 4000 })
    expect(add.mock.calls.map(([options]) => options.duration)).toEqual([3000, 6000])
  })

  describe('around the control with focus', () => {
    let made: KitSizeWatcher[] = []
    let draw: () => void = () => undefined
    // The window is 1000 by 700. The toasts lie at its top right, or at its foot once the stack
    // has moved there; one control sits under each place, and one under neither.
    let places: Record<string, DOMRect> = {}

    beforeEach(() => {
      made = sizesReported()
      draw = framesDrawn()
      places = {
        '.kit-toast-stack--bottom .kit-toast': new DOMRect(600, 620, 380, 60),
        '.kit-toast': new DOMRect(600, 20, 380, 60),
        '#top': new DOMRect(880, 30, 100, 44),
        '#foot': new DOMRect(880, 630, 100, 44),
        '#clear': new DOMRect(0, 300, 100, 44),
      }
      layOut(
        (element) => Object.entries(places).find(([selector]) => element.matches(selector))?.[1],
      )
    })

    /** A page with a control at the top, one at the foot and one in neither, under its toasts. */
    async function page(): Promise<(id: string) => HTMLElement> {
      const controls = kept(
        mount(() => ['top', 'foot', 'clear'].map((id) => h('button', { id, type: 'button' }, id)), {
          attachTo: document.body,
        }),
      )
      kept(mount(KitToastHost, { attachTo: document.body }))
      useToast().info('Copied the link')
      await settle()
      return (id) => controls.get(`#${id}`).element as HTMLElement
    }

    /** The edge the toasts keep to, once the next frame is drawn. */
    async function edge(): Promise<string> {
      draw()
      await nextTick()
      return document.querySelector('.kit-toast-stack--bottom') ? 'bottom' : 'top'
    }

    it('moves to the foot while the control with focus lies under a toast, and back once it lies under one there', async () => {
      const control = await page()
      expect(await edge()).toBe('top')
      control('top').focus()
      expect(await edge()).toBe('bottom')

      control('clear').focus()
      expect(await edge()).toBe('bottom')

      control('foot').focus()
      expect(await edge()).toBe('top')
      expect(await axeFindings(document.body)).toEqual([])
    })

    it('moves only to hide less of a control too tall to clear at either edge', async () => {
      const control = await page()
      // From 30 to 630: 50 px of it under the toasts at the top, and 10 px at the foot.
      places['#clear'] = new DOMRect(880, 30, 100, 600)
      control('clear').focus()
      expect(await edge()).toBe('bottom')
      control('top').focus()
      control('clear').focus()
      expect(await edge()).toBe('bottom')

      // From 10 to 680: 60 px at the top, and as much at the foot.
      places['#clear'] = new DOMRect(880, 10, 100, 670)
      control('top').focus()
      control('clear').focus()
      expect(await edge()).toBe('bottom')
    })

    it('stays for a control in the toasts, and one a press focused', async () => {
      const control = await page()
      const dismiss = document.querySelector<HTMLElement>('.kit-toast button[aria-label="Dismiss"]')
      expect(dismiss).not.toBeNull()
      dismiss?.focus()
      expect(document.activeElement).toBe(dismiss)
      expect(await edge()).toBe('top')

      // A press focuses what lies under the pointer, and the browser draws it no ring.
      const matches = Element.prototype.matches
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        return selector === ':focus-visible' ? false : matches.call(this, selector)
      })
      control('top').focus()
      expect(await edge()).toBe('top')
    })

    it('asks again as the page scrolls, as the window resizes, and as toasts come and go', async () => {
      const control = await page()
      control('clear').focus()
      expect(await edge()).toBe('top')

      // The page scrolls the control under the toasts at the top.
      places['#clear'] = new DOMRect(880, 40, 100, 44)
      document.dispatchEvent(new Event('scroll'))
      expect(await edge()).toBe('bottom')

      // A narrower window brings it under them at the foot.
      places['#clear'] = new DOMRect(880, 640, 100, 44)
      window.dispatchEvent(new Event('resize'))
      expect(await edge()).toBe('top')

      // Another toast, at the top, comes over it: the stack moves in the frame it is drawn.
      places['#clear'] = new DOMRect(880, 50, 100, 44)
      const stack = made.find((watcher) => watcher.watching.length > 0)
      expect(stack?.watching).toEqual([document.querySelector('.kit-toast-stack')])
      stack?.report()
      expect(await edge()).toBe('bottom')

      // Once the last goes, the next shows at the top again.
      dismissAllToasts()
      await settle()
      expect(toasts()).toEqual([])
      stack?.report()
      expect(await edge()).toBe('top')
    })
  })

  it('closes a toast on its Dismiss button', async () => {
    kept(mount(KitToastHost, { attachTo: document.body }))
    useToast().success('Saved')
    await settle()
    const dismiss = toasts()[0]?.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')
    expect(dismiss?.getAttribute('title')).toBe('Dismiss')
    dismiss?.click()
    await settle()
    expect(toasts().every((element) => element.dataset.state === 'closed')).toBe(true)
  })
})
