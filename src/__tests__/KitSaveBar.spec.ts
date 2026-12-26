import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import KitConfirmHost from '../components/KitConfirmHost.vue'
import KitSaveBar from '../components/KitSaveBar.vue'
import type { KitSaveState } from '../components/KitSaveBar.vue'
import { announce } from '../composables/useAnnouncer'
import { useLeaveGuard } from '../composables/useLeaveGuard'
import type { KitLeaveGuard, KitLeaveGuardOptions } from '../composables/useLeaveGuard'
import { axeFindings, framesDrawn, kept, layOut, sizesReported, unmountKept } from './helpers'
import type { KitSizeWatcher } from './helpers'

vi.mock(import('../composables/useAnnouncer'), async (original) => ({
  ...(await original()),
  announce: vi.fn(),
}))

afterEach(unmountKept)
beforeEach(() => {
  vi.mocked(announce).mockClear()
})

async function settle(): Promise<void> {
  await flushPromises()
  await nextTick()
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent.trim() === name,
  )
  if (!found) {
    throw new Error(`No "${name}" button.`)
  }
  return found
}

function words(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll('button').map((found) => found.text())
}

describe('KitSaveBar', () => {
  it('shows nothing while clean, and Save and Discard while dirty, with nothing axe finds', async () => {
    const wrapper = kept(mount(KitSaveBar, { props: { state: 'clean' }, attachTo: document.body }))
    expect(wrapper.find('.kit-save-bar').exists()).toBe(false)

    await wrapper.setProps({ state: 'dirty' })
    expect(wrapper.get('.kit-save-bar__message').text()).toBe('You have unsaved changes.')
    expect(words(wrapper)).toEqual(['Discard', 'Save'])
    expect(announce).toHaveBeenCalledWith('You have unsaved changes.', 'polite')
    expect(await axeFindings(wrapper)).toEqual([])

    await wrapper.get('button.kit-button--primary').trigger('click')
    await wrapper.get('button.kit-button--secondary').trigger('click')
    expect(wrapper.emitted('save')).toHaveLength(1)
    expect(wrapper.emitted('discard')).toHaveLength(1)
  })

  it('holds both buttons while saving, then says it saved', async () => {
    const wrapper = kept(mount(KitSaveBar, { props: { state: 'dirty' as KitSaveState } }))
    await wrapper.setProps({ state: 'saving' })
    expect(wrapper.get('.kit-save-bar__message').text()).toBe('Saving…')
    expect(wrapper.findAll('button').every((found) => found.element.disabled)).toBe(true)
    expect(wrapper.get('button.kit-button--primary').attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ state: 'saved' })
    expect(wrapper.get('.kit-save-bar__message').text()).toBe('Saved.')
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(announce).toHaveBeenLastCalledWith('Saved.', 'polite')
  })

  it('offers Reload on a conflict, washed in the warning tone, and says so at once', async () => {
    const wrapper = kept(
      mount(KitSaveBar, {
        props: { state: 'dirty' as KitSaveState, reloadLabel: 'Load theirs' },
        slots: { 'reload-icon': () => h('svg', { 'data-icon': 'reload' }) },
        attachTo: document.body,
      }),
    )
    await wrapper.setProps({ state: 'conflict' })
    expect(wrapper.get('.kit-save-bar').classes()).toContain('kit-save-bar--conflict')
    expect(words(wrapper)).toEqual(['Load theirs'])
    expect(wrapper.find('[data-icon="reload"]').exists()).toBe(true)
    expect(announce).toHaveBeenLastCalledWith(
      expect.stringContaining('changed somewhere else') as string,
      'assertive',
    )
    expect(await axeFindings(wrapper)).toEqual([])
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('reload')).toHaveLength(1)

    vi.mocked(announce).mockClear()
    await wrapper.setProps({ state: 'clean' })
    expect(announce).not.toHaveBeenCalled()
  })
})

/**
 * A form ending in its save bar: a Title field, a field beside the bar and a button drawn after
 * it, attached to the document so focus reaches them. `box` scrolls in a box of its own, else in
 * the page.
 */
async function form(state: KitSaveState, box = false) {
  const shown = ref(state)
  const wrapper = kept(
    mount(
      () =>
        h('div', { class: 'form', style: box ? 'overflow-y: auto' : undefined }, [
          h('input', { id: 'title', 'aria-label': 'Title' }),
          h('input', { id: 'beside', 'aria-label': 'Beside' }),
          h(KitSaveBar, { state: shown.value }),
          h('button', { id: 'over', type: 'button' }, 'Over the bar'),
        ]),
      { attachTo: document.body },
    ),
  )
  const control = (id: string): HTMLElement => wrapper.get(`#${id}`).element as HTMLElement
  // The bar takes up its room once it is drawn, after the page mounts.
  await nextTick()
  return { shown, wrapper, control }
}

const page = document.documentElement

describe('KitSaveBar, around the control with focus', () => {
  let made: KitSizeWatcher[] = []
  let draw: () => void = () => undefined
  // The window is 1000 wide; the bar lies over its foot, from 600 to 660, and Title under it.
  let places: Record<string, DOMRect> = {}

  beforeEach(() => {
    made = sizesReported()
    draw = framesDrawn()
    places = {
      '.kit-save-bar': new DOMRect(0, 600, 800, 60),
      '#title': new DOMRect(0, 620, 400, 44),
      '#beside': new DOMRect(820, 620, 100, 44),
    }
    layOut((element) => Object.entries(places).find(([selector]) => element.matches(selector))?.[1])
  })

  afterEach(() => {
    page.removeAttribute('style')
  })

  /** Focuses a control as a key would, and draws the frame after. */
  function focus(element: HTMLElement | null | undefined): void {
    element?.focus()
    draw()
  }

  function bar(): HTMLElement {
    const found = document.querySelector<HTMLElement>('.kit-save-bar')
    if (!found) {
      throw new Error('No save bar.')
    }
    return found
  }

  it('keeps room for itself at the foot of the page while it shows, and gives it back as it goes', async () => {
    const { shown } = await form('dirty')
    expect(page.hasAttribute('data-kit-save-bar-room')).toBe(true)
    expect(page.style.getPropertyValue('--kit-save-bar-room')).toBe('60px')

    // Held up 16 px from the foot, it keeps as much again over itself as a gap, and it grows.
    bar().style.bottom = '16px'
    places['.kit-save-bar'] = new DOMRect(0, 580, 800, 80.4)
    made.at(-1)?.report()
    expect(page.style.getPropertyValue('--kit-save-bar-room')).toBe('113px')

    shown.value = 'clean'
    await nextTick()
    expect(page.hasAttribute('data-kit-save-bar-room')).toBe(false)
    expect(page.style.getPropertyValue('--kit-save-bar-room')).toBe('')
    expect(made.at(-1)?.watching).toEqual([])
  })

  it('keeps the most room any bar on the page asks for, until the last goes', async () => {
    const first = await form('dirty')
    const second = await form('dirty')
    // The first is 60 tall, and the second, drawn with no height, is held up 20 px.
    const [, two] = [...document.querySelectorAll<HTMLElement>('.kit-save-bar')]
    two?.setAttribute('data-second', '')
    two?.style.setProperty('bottom', '20px')
    places = { '[data-second]': new DOMRect(), ...places }
    for (const watcher of made) {
      watcher.report()
    }
    expect(page.style.getPropertyValue('--kit-save-bar-room')).toBe('60px')

    first.wrapper.unmount()
    expect(page.style.getPropertyValue('--kit-save-bar-room')).toBe('40px')
    second.wrapper.unmount()
    expect(page.hasAttribute('data-kit-save-bar-room')).toBe(false)
  })

  it('scrolls a control under it up clear as it takes focus, as high as it is held up', async () => {
    const scrolled = vi.spyOn(page, 'scrollBy')
    const { control } = await form('dirty')
    bar().style.bottom = '16px'
    focus(control('title'))
    // From 664 to 16 px over the bar's top at 600.
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ top: 80, behavior: 'instant' })
  })

  it('leaves a control beside it, one drawn over it, its own buttons, and one a press focused', async () => {
    const scrolled = vi.spyOn(page, 'scrollBy')
    const { control } = await form('dirty')
    places['#over'] = new DOMRect(0, 620, 400, 44)
    focus(control('beside'))
    focus(control('over'))
    focus(bar().querySelector('button'))
    expect(document.activeElement?.textContent.trim()).toBe('Discard')

    // A press focuses what lies under the pointer, and the browser draws it no ring.
    const matches = Element.prototype.matches
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':focus-visible' ? false : matches.call(this, selector)
    })
    focus(control('title'))
    expect(scrolled).not.toHaveBeenCalled()
  })

  it('shows a control taller than the room left over it from its top, and leaves one already past the top', async () => {
    const scrolled = vi.spyOn(page, 'scrollBy')
    const { control } = await form('dirty')
    places['#title'] = new DOMRect(0, 30, 400, 640)
    focus(control('title'))
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ top: 30, behavior: 'instant' })

    focus(control('beside'))
    places['#title'] = new DOMRect(0, -10, 400, 680)
    focus(control('title'))
    expect(scrolled).toHaveBeenCalledOnce()
  })

  it('scrolls the control with focus clear as it shows over it, and as it grows', async () => {
    const scrolled = vi.spyOn(page, 'scrollBy')
    const { shown, control } = await form('clean')
    focus(control('title'))
    expect(scrolled).not.toHaveBeenCalled()

    shown.value = 'dirty'
    await nextTick()
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ top: 64, behavior: 'instant' })
    places['.kit-save-bar'] = new DOMRect(0, 560, 800, 100)
    made.at(-1)?.report()
    expect(scrolled).toHaveBeenLastCalledWith({ top: 104, behavior: 'instant' })
  })

  it('keeps its room in a box of its own that scrolls, and scrolls that box', async () => {
    const { wrapper, control } = await form('dirty', true)
    const box = wrapper.get('.form').element as HTMLElement
    places['.form'] = new DOMRect(0, 100, 1000, 600)
    const scrolled = vi.spyOn(box, 'scrollBy')
    expect(box.style.getPropertyValue('--kit-save-bar-room')).toBe('60px')
    expect(page.hasAttribute('data-kit-save-bar-room')).toBe(false)
    focus(control('title'))
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ top: 64, behavior: 'instant' })
  })
})

/** A page holding work or not, with the guard set up in its setup. */
function guarded(options: KitLeaveGuardOptions = {}) {
  const holding = ref(true)
  let guard: KitLeaveGuard | undefined
  const page = kept(
    mount(
      defineComponent({
        setup() {
          guard = useLeaveGuard(() => holding.value, options)
          return () => h('p', 'A form')
        },
      }),
    ),
  )
  if (!guard) {
    throw new Error('The guard wasn’t set up.')
  }
  return { holding, guard, page }
}

describe('useLeaveGuard', () => {
  it('has the browser ask before the page goes while it holds work, until let go', () => {
    const { holding, page } = guarded()
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)

    holding.value = false
    const clean = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(clean)
    expect(clean.defaultPrevented).toBe(false)

    holding.value = true
    page.unmount()
    const after = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
  })

  it('asks through the confirm dialog before a move the router makes, and goes only if told', async () => {
    kept(mount(KitConfirmHost, { attachTo: document.body }))
    let routeGuard: (() => boolean | Promise<boolean>) | undefined
    const { holding } = guarded({
      onBeforeRouteLeave: (given) => {
        routeGuard = given
      },
    })
    const staying = routeGuard?.()
    await settle()
    const question = document.querySelector('[role="alertdialog"]')
    expect(question?.textContent).toContain('Leave without saving?')
    button('Stay').click()
    expect(await staying).toBe(false)
    await settle()

    const going = routeGuard?.()
    await settle()
    button('Leave').click()
    expect(await going).toBe(true)

    holding.value = false
    expect(routeGuard?.()).toBe(true)
  })

  it('asks in its own words before a leaving of the page’s own, and not at all with nothing held', async () => {
    kept(mount(KitConfirmHost, { attachTo: document.body }))
    const { holding, guard } = guarded({
      title: 'Close without saving?',
      message: 'The note you were writing goes.',
      leaveLabel: 'Close it',
      stayLabel: 'Keep writing',
    })
    const closing = guard.mayLeave()
    await settle()
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'Close without saving?',
    )
    button('Keep writing').click()
    expect(await closing).toBe(false)

    holding.value = false
    expect(await guard.mayLeave()).toBe(true)
  })
})
