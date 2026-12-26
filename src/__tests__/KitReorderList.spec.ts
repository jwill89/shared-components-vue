import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive, watch } from 'vue'
import { mount } from '@vue/test-utils'
import KitReorderList from '../components/KitReorderList.vue'
import { announce } from '../composables/useAnnouncer'
import { axeFindings, framesDrawn, kept, unmountKept } from './helpers'

vi.mock(import('../composables/useAnnouncer'), async (original) => ({
  ...(await original()),
  announce: vi.fn(),
}))

afterEach(() => {
  unmountKept()
  vi.unstubAllGlobals()
})
beforeEach(() => {
  vi.mocked(announce).mockClear()
})

interface Page {
  id: number
  title: string
}

/** A list of three pages, its arrows shown, its model kept as a page keeps it. */
function pages(props: Record<string, unknown> = {}) {
  const state = reactive({
    rows: [
      { id: 1, title: 'Welcome' },
      { id: 2, title: 'Rules' },
      { id: 3, title: 'Menu' },
    ] as Page[],
  })
  const moves: [Page, number, number][] = []
  const wrapper = kept(
    mount(
      {
        render: () =>
          h(KitReorderList<Page>, {
            label: 'Pages',
            rowKey: 'id',
            rowLabel: 'title',
            arrows: true,
            ...props,
            modelValue: state.rows,
            'onUpdate:modelValue': (next: Page[]) => {
              state.rows = next
            },
            onMove: (row: Page, from: number, to: number) => {
              moves.push([row, from, to])
            },
          }),
      },
      { attachTo: document.body },
    ),
  )
  return { wrapper, state, moves }
}

function titles(state: { rows: Page[] }): string[] {
  return state.rows.map((row) => row.title)
}

function button(name: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.getAttribute('aria-label') === name,
  )
  if (!found) {
    throw new Error(`No button is named “${name}”.`)
  }
  return found
}

function key(target: Element, name: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

function pointer(target: Element, type: string, clientY: number): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerType: 'mouse', button: 0, clientY }),
  )
}

/** Lays the rows out 44 px apart from the top, as a browser would, for a drag to measure. */
function layOut(wrapper: ReturnType<typeof pages>['wrapper']): void {
  const rows = wrapper.findAll('li')
  wrapper.get('ol').element.getBoundingClientRect = () => new DOMRect(0, 0, 300, rows.length * 44)
  rows.forEach((row, index) => {
    row.element.getBoundingClientRect = () => new DOMRect(0, index * 44, 300, 44)
  })
}

/** Where each row is drawn while one is in hand: how far it is moved from its own place. */
function shifts(wrapper: ReturnType<typeof pages>['wrapper']): string[] {
  return wrapper.findAll('li').map((row) => row.element.style.transform)
}

describe('KitReorderList', () => {
  it('names the list and each row’s buttons, with the ends’ buttons off, and nothing axe finds', async () => {
    const { wrapper } = pages()
    expect(wrapper.get('ol').attributes('aria-label')).toBe('Pages')
    expect(
      wrapper.findAll('li').map((row) => row.find('.kit-reorder-list__content').text()),
    ).toEqual(['Welcome', 'Rules', 'Menu'])
    expect(button('Move Welcome up').disabled).toBe(true)
    expect(button('Move Menu down').disabled).toBe(true)
    expect(button('Move Rules: drag, or press the up and down arrow keys').disabled).toBe(false)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('shows its arrows once its switch is on, and hides them again', async () => {
    const { wrapper } = pages({ arrows: undefined })
    const arrows = () => wrapper.findAll('.kit-reorder-list__moves')
    const toggle = wrapper.get<HTMLButtonElement>('[role="switch"]')
    expect(wrapper.get(`label[for="${toggle.element.id}"]`).text()).toBe('Arrow buttons')
    expect(arrows()).toHaveLength(0)
    // The handle is there either way, and says how it moves its row.
    expect(wrapper.get('[data-move="handle"]').attributes('title')).toBe(
      'Move Welcome: drag, or press the up and down arrow keys',
    )
    expect(await axeFindings(wrapper)).toEqual([])

    toggle.element.click()
    await nextTick()
    expect(toggle.attributes('aria-checked')).toBe('true')
    expect(arrows()).toHaveLength(3)

    toggle.element.click()
    await nextTick()
    expect(arrows()).toHaveLength(0)
  })

  it('tells the page when its switch is pressed, for the page to keep', async () => {
    const told: boolean[] = []
    const { wrapper } = pages({
      arrows: false,
      'onUpdate:arrows': (on: boolean) => {
        told.push(on)
      },
    })
    wrapper.get<HTMLButtonElement>('[role="switch"]').element.click()
    await nextTick()
    expect(told).toEqual([true])
    // The page's own value stands until it passes the new one back.
    expect(wrapper.find('.kit-reorder-list__moves').exists()).toBe(false)
  })

  it('draws no switch where the page has one of its own, or with nothing to put in order', async () => {
    const { wrapper } = pages({ hideSwitch: true })
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.find('.kit-reorder-list__bar').exists()).toBe(false)
    expect(wrapper.findAll('.kit-reorder-list__moves')).toHaveLength(3)

    const { wrapper: short, state } = pages()
    state.rows = state.rows.slice(0, 1)
    await nextTick()
    expect(short.find('[role="switch"]').exists()).toBe(false)
  })

  it('gives the page’s class to the list, and its hint a place beside the switch', () => {
    const wrapper = kept(
      mount(KitReorderList<Page>, {
        props: {
          label: 'Pages',
          rowKey: 'id',
          rowLabel: 'title',
          modelValue: [
            { id: 1, title: 'Welcome' },
            { id: 2, title: 'Rules' },
          ],
        },
        attrs: { class: 'my-pages' },
        slots: { hint: 'Drag a page by its handle.' },
      }),
    )
    expect(wrapper.get('ol').classes()).toContain('my-pages')
    expect(wrapper.classes()).not.toContain('my-pages')
    expect(wrapper.get('.kit-reorder-list__bar').text()).toContain('Drag a page by its handle.')
  })

  it('draws a row’s moves as arrows beside its handle, ahead of what the row shows', () => {
    const { wrapper } = pages()
    const row = wrapper.get('li')
    expect(row.findAll('[data-move]').map((move) => move.attributes('data-move'))).toEqual([
      'handle',
      'up',
      'down',
    ])
    expect(row.element.lastElementChild?.textContent).toBe('Welcome')
    for (const way of ['up', 'down']) {
      const move = row.get(`[data-move="${way}"]`)
      expect(move.find(`[data-glyph="${way}"]`).exists()).toBe(true)
      expect(move.text()).toBe('')
      // Pointed at, it says what it does.
      expect(move.attributes('title')).toBe(`Move Welcome ${way}`)
    }
  })

  it('shows a page’s own words in place of the arrows', () => {
    const { wrapper } = pages({ upText: 'Sooner', downText: 'Later' })
    const moves = wrapper.get('li').findAll('.kit-reorder-list__moves button')
    expect(moves.map((move) => move.text())).toEqual(['Sooner', 'Later'])
    expect(moves.map((move) => move.attributes('aria-label'))).toEqual([
      'Move Welcome up',
      'Move Welcome down',
    ])
    expect(wrapper.find('.kit-reorder-list__moves [data-glyph]').exists()).toBe(false)
  })

  it('moves a row by its buttons, the focus going with it, and says where it went', async () => {
    const { state, moves } = pages()
    button('Move Welcome down').click()
    await nextTick()
    await nextTick()
    expect(titles(state)).toEqual(['Rules', 'Welcome', 'Menu'])
    expect(moves).toEqual([[{ id: 1, title: 'Welcome' }, 0, 1]])
    expect(announce).toHaveBeenCalledWith('Welcome, 2 of 3', 'polite')
    expect(document.activeElement).toBe(button('Move Welcome down'))

    button('Move Welcome down').click()
    await nextTick()
    await nextTick()
    expect(titles(state)).toEqual(['Rules', 'Menu', 'Welcome'])
    // At the end, its Down is off, so the focus rests on its handle.
    expect(document.activeElement?.getAttribute('data-move')).toBe('handle')
  })

  it('keeps the focus on a moved row’s own button where the row holds a list of its own', async () => {
    const sections = reactive({
      rows: [
        { id: 1, title: 'About you' },
        { id: 2, title: 'Your visit' },
        { id: 3, title: 'Your dinner' },
      ] as Page[],
    })
    kept(
      mount(
        {
          render: () =>
            h(
              KitReorderList<Page>,
              {
                label: 'Sections',
                rowKey: 'id',
                rowLabel: 'title',
                arrows: true,
                modelValue: sections.rows,
                'onUpdate:modelValue': (next: Page[]) => {
                  sections.rows = next
                },
              },
              {
                // Each section holds its questions, a list of their own.
                row: ({ row }: { row: Page }) =>
                  h(KitReorderList<Page>, {
                    label: `Questions in ${row.title}`,
                    rowKey: 'id',
                    rowLabel: 'title',
                    arrows: true,
                    modelValue: [
                      { id: 1, title: `${row.title}: name` },
                      { id: 2, title: `${row.title}: age` },
                    ],
                  }),
              },
            ),
        },
        { attachTo: document.body },
      ),
    )
    button('Move About you down').click()
    await nextTick()
    await nextTick()
    expect(titles(sections)).toEqual(['Your visit', 'About you', 'Your dinner'])
    // Its own Down, not the first of its questions' buttons, which come before it in the row.
    expect(document.activeElement).toBe(button('Move About you down'))
  })

  it('moves a row by the arrow keys on its handle, and Home and End take it to either end', async () => {
    const { state } = pages()
    const handle = button('Move Menu: drag, or press the up and down arrow keys')
    expect(key(handle, 'ArrowUp').defaultPrevented).toBe(true)
    await nextTick()
    await nextTick()
    expect(titles(state)).toEqual(['Welcome', 'Menu', 'Rules'])
    expect(document.activeElement).toBe(
      button('Move Menu: drag, or press the up and down arrow keys'),
    )

    key(button('Move Menu: drag, or press the up and down arrow keys'), 'Home')
    await nextTick()
    expect(titles(state)).toEqual(['Menu', 'Welcome', 'Rules'])
    key(button('Move Menu: drag, or press the up and down arrow keys'), 'End')
    await nextTick()
    expect(titles(state)).toEqual(['Welcome', 'Rules', 'Menu'])
    // A key past the end, or one it doesn't use, leaves the list and the key alone.
    expect(
      key(button('Move Menu: drag, or press the up and down arrow keys'), 'ArrowDown')
        .defaultPrevented,
    ).toBe(true)
    expect(
      key(button('Move Menu: drag, or press the up and down arrow keys'), 'a').defaultPrevented,
    ).toBe(false)
    expect(titles(state)).toEqual(['Welcome', 'Rules', 'Menu'])
  })

  it('carries a dragged row with the pointer, the rows it passes moving aside to make its room', async () => {
    const { wrapper, state } = pages()
    layOut(wrapper)
    const handle = wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    pointer(handle, 'pointerdown', 20)
    pointer(handle, 'pointermove', 60)
    await nextTick()
    expect(wrapper.get('ol').classes()).toContain('kit-reorder-list--moving')
    expect(wrapper.findAll('li')[0]?.classes()).toContain('kit-reorder-list__row--held')
    // 40 px down, its bottom past the second row's middle: the second moves up into its place.
    expect(shifts(wrapper)).toEqual(['translateY(40px)', 'translateY(-44px)', 'translateY(0px)'])

    // Carried past the list's end, it stops at the bottom, and the rows above it close up.
    pointer(handle, 'pointermove', 400)
    await nextTick()
    expect(shifts(wrapper)).toEqual(['translateY(88px)', 'translateY(-44px)', 'translateY(-44px)'])
    pointer(handle, 'pointerup', 400)
    await nextTick()
    expect(titles(state)).toEqual(['Rules', 'Menu', 'Welcome'])
    expect(wrapper.find('.kit-reorder-list__row--held').exists()).toBe(false)
    expect(shifts(wrapper)).toEqual(['', '', ''])
  })

  it('puts a dragged row back on Escape, and takes no drag while off', async () => {
    const { wrapper, state } = pages()
    layOut(wrapper)
    const handle = wrapper.findAll('.kit-reorder-list__handle')[2]?.element as HTMLElement
    pointer(handle, 'pointerdown', 110)
    pointer(handle, 'pointermove', 10)
    await nextTick()
    // Held against the top, it would land first, the two rows above it moving down.
    expect(shifts(wrapper)).toEqual(['translateY(44px)', 'translateY(44px)', 'translateY(-88px)'])
    key(handle, 'Escape')
    pointer(handle, 'pointerup', 10)
    await nextTick()
    expect(titles(state)).toEqual(['Welcome', 'Rules', 'Menu'])

    await wrapper.setProps({})
    const off = pages({ disabled: true })
    const offHandle = off.wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    expect((offHandle as HTMLButtonElement).disabled).toBe(true)
    pointer(offHandle, 'pointerdown', 20)
    pointer(offHandle, 'pointermove', 120)
    pointer(offHandle, 'pointerup', 120)
    key(offHandle, 'ArrowDown')
    await nextTick()
    expect(titles(off.state)).toEqual(['Welcome', 'Rules', 'Menu'])
  })

  it('moves a row up by its Up button, and leaves the list as it was when a drag goes nowhere', async () => {
    const { wrapper, state } = pages()
    button('Move Menu up').click()
    await nextTick()
    await nextTick()
    expect(titles(state)).toEqual(['Welcome', 'Menu', 'Rules'])
    expect(document.activeElement).toBe(button('Move Menu up'))

    layOut(wrapper)
    const handle = wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    pointer(handle, 'pointerdown', 20)
    pointer(handle, 'pointerup', 20)
    pointer(handle, 'pointerdown', 20)
    pointer(handle, 'pointermove', 120)
    pointer(handle, 'pointercancel', 120)
    pointer(handle, 'pointerup', 120)
    await nextTick()
    expect(titles(state)).toEqual(['Welcome', 'Menu', 'Rules'])
  })

  it('scrolls the frame it sits in, where one scrolls, for as long as a row is held at its edge', async () => {
    const draw = framesDrawn()
    const frame = document.createElement('div')
    frame.style.overflowY = 'auto'
    Object.defineProperty(frame, 'scrollHeight', { value: 400 })
    Object.defineProperty(frame, 'clientHeight', { value: 100 })
    frame.getBoundingClientRect = () => new DOMRect(0, 200, 300, 100)
    const scrolled = vi.fn()
    frame.scrollBy = scrolled
    document.body.append(frame)
    const wrapper = kept(
      mount(KitReorderList<Page>, {
        props: {
          label: 'Pages',
          rowKey: 'id',
          rowLabel: 'title',
          modelValue: [
            { id: 1, title: 'Welcome' },
            { id: 2, title: 'Rules' },
          ],
        },
        attachTo: frame,
      }),
    )
    const handle = wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    // Picked up near the top edge, it scrolls nothing until it is carried toward that edge.
    pointer(handle, 'pointerdown', 220)
    draw()
    expect(scrolled).not.toHaveBeenCalled()
    pointer(handle, 'pointermove', 200)
    draw()
    draw()
    expect(scrolled.mock.calls).toEqual([
      [{ top: -16, behavior: 'instant' }],
      [{ top: -16, behavior: 'instant' }],
    ])
    // Slower further from the edge, and not at all once it is let go.
    pointer(handle, 'pointermove', 276)
    draw()
    expect(scrolled).toHaveBeenLastCalledWith({ top: 8, behavior: 'instant' })
    pointer(handle, 'pointerup', 276)
    draw()
    expect(scrolled).toHaveBeenCalledTimes(3)
    wrapper.unmount()
    frame.remove()
  })

  it('scrolls the page, the row in hand going with it', async () => {
    const draw = framesDrawn()
    const { wrapper } = pages()
    layOut(wrapper)
    const page = document.scrollingElement ?? document.documentElement
    const scrolled = vi.fn((by: ScrollToOptions) => {
      page.scrollTop += by.top ?? 0
    })
    page.scrollBy = scrolled as unknown as typeof page.scrollBy
    const handle = wrapper.findAll('.kit-reorder-list__handle')[1]?.element as HTMLElement
    pointer(handle, 'pointerdown', 60)
    page.scrollTop = 100
    pointer(handle, 'pointermove', 55)
    pointer(handle, 'pointermove', window.innerHeight)
    draw()
    expect(scrolled).toHaveBeenLastCalledWith({ top: 16, behavior: 'instant' })
    expect(page.scrollTop).toBe(116)
    pointer(handle, 'pointercancel', window.innerHeight)
    page.scrollTop = 0
  })

  it('lets rows come and go while one is in hand, and moves it among those there are then', async () => {
    const { wrapper, state, moves } = pages()
    layOut(wrapper)
    const handle = wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    pointer(handle, 'pointerdown', 20)
    pointer(handle, 'pointermove', 60)
    state.rows = [
      { id: 1, title: 'Welcome' },
      { id: 3, title: 'Menu' },
      { id: 4, title: 'Prizes' },
    ]
    await nextTick()
    expect(
      wrapper.findAll('li').map((row) => row.get('.kit-reorder-list__content').text()),
    ).toEqual(['Welcome', 'Rules', 'Menu'])
    pointer(handle, 'pointermove', 400)
    pointer(handle, 'pointerup', 400)
    await nextTick()
    // Prizes, which came after Menu, stays after it, and Rules is gone.
    expect(titles(state)).toEqual(['Menu', 'Prizes', 'Welcome'])
    expect(moves).toEqual([[{ id: 1, title: 'Welcome' }, 0, 2]])
    expect(announce).toHaveBeenCalledWith('Welcome, 3 of 3', 'polite')
  })

  it('moves nothing where the row in hand is gone by the time it is let go', async () => {
    const { wrapper, state, moves } = pages()
    layOut(wrapper)
    const handle = wrapper.findAll('.kit-reorder-list__handle')[0]?.element as HTMLElement
    pointer(handle, 'pointerdown', 20)
    pointer(handle, 'pointermove', 60)
    state.rows = state.rows.slice(1)
    await nextTick()
    pointer(handle, 'pointerup', 60)
    await nextTick()
    expect(titles(state)).toEqual(['Rules', 'Menu'])
    expect(moves).toEqual([])
  })

  it('reads a moved row by the name it had, where the page names rows by their place', async () => {
    let first = 1
    const { state } = pages({
      rowLabel: (row: Page) => (row.id === first ? 'the cover' : `picture ${String(row.id)}`),
    })
    watch(
      () => state.rows,
      (rows) => {
        first = rows[0]?.id ?? 0
      },
      { flush: 'sync' },
    )
    button('Move the cover down').click()
    await nextTick()
    expect(titles(state)).toEqual(['Rules', 'Welcome', 'Menu'])
    expect(announce).toHaveBeenCalledWith('the cover, 2 of 3', 'polite')
  })

  it('takes a row’s content from its slot, and its key and name from functions', () => {
    const wrapper = kept(
      mount(KitReorderList<Page>, {
        props: {
          label: 'Pages',
          arrows: true,
          rowKey: (row: Page) => `page-${String(row.id)}`,
          rowLabel: (row: Page) => row.title.toUpperCase(),
          modelValue: [{ id: 1, title: 'Welcome' }],
        },
        slots: { row: ({ row }: { row: Page }) => h('strong', row.title) },
      }),
    )
    expect(wrapper.find('strong').text()).toBe('Welcome')
    expect(wrapper.find('[data-move="up"]').attributes('aria-label')).toBe('Move WELCOME up')
  })

  describe('as a grid', () => {
    const five = ['Fern', 'Moss', 'Reed', 'Sage', 'Thyme'].map((title, id) => ({ id, title }))

    /** Five cards in a grid three across, 100 px square and 10 px apart, as a browser lays them. */
    function cards(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
      const state = reactive({ rows: [...five] as Page[] })
      const wrapper = kept(
        mount(
          {
            render: () =>
              h(
                KitReorderList<Page>,
                {
                  label: 'Pictures',
                  rowKey: 'id',
                  rowLabel: 'title',
                  layout: 'grid',
                  arrows: true,
                  ...props,
                  modelValue: state.rows,
                  'onUpdate:modelValue': (next: Page[]) => {
                    state.rows = next
                  },
                },
                slots,
              ),
          },
          { attachTo: document.body },
        ),
      )
      wrapper.get('ol').element.getBoundingClientRect = () => new DOMRect(0, 0, 320, 210)
      const place = () => {
        wrapper.findAll('ol > li').forEach((card, index) => {
          card.element.getBoundingClientRect = () =>
            new DOMRect((index % 3) * 110, Math.floor(index / 3) * 110, 100, 100)
        })
      }
      place()
      return { wrapper, state, place }
    }

    function mouse(target: Element, type: string, x: number, y: number, more = {}): void {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: 'mouse',
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          clientX: x,
          clientY: y,
          ...more,
        }),
      )
    }

    it('names its buttons earlier and later, drawn as arrows unless given words', async () => {
      const { wrapper } = cards()
      expect(button('Move Fern earlier').disabled).toBe(true)
      expect(button('Move Fern later').querySelector('[data-glyph="next"]')).not.toBeNull()
      expect(button('Move Moss: drag, or press the arrow keys').disabled).toBe(false)
      expect(await axeFindings(wrapper)).toEqual([])
      wrapper.unmount()
      cards({ upText: 'Back', downText: 'On', downLabel: (name: string) => `On, ${name}` })
      expect(button('Move Moss earlier').textContent.trim()).toBe('Back')
      expect(button('On, Moss').textContent.trim()).toBe('On')
    })

    it('moves a card across and up and down by the arrow keys', async () => {
      const { state, place } = cards()
      async function press(name: string, arrow: string): Promise<string[]> {
        place()
        key(button(`Move ${name}: drag, or press the arrow keys`), arrow)
        await nextTick()
        await nextTick()
        return titles(state)
      }
      expect(await press('Fern', 'ArrowDown')).toEqual(['Moss', 'Reed', 'Sage', 'Fern', 'Thyme'])
      expect(document.activeElement).toBe(button('Move Fern: drag, or press the arrow keys'))
      expect(await press('Fern', 'ArrowUp')).toEqual(['Fern', 'Moss', 'Reed', 'Sage', 'Thyme'])
      expect(await press('Fern', 'ArrowRight')).toEqual(['Moss', 'Fern', 'Reed', 'Sage', 'Thyme'])
      expect(await press('Fern', 'ArrowLeft')).toEqual(['Fern', 'Moss', 'Reed', 'Sage', 'Thyme'])
      // Off the top, or down from the last line, it stays; with none under it, it goes last.
      expect(await press('Moss', 'ArrowUp')).toEqual(titles({ rows: five }))
      expect(await press('Sage', 'ArrowDown')).toEqual(titles({ rows: five }))
      expect(await press('Reed', 'ArrowDown')).toEqual(['Fern', 'Moss', 'Sage', 'Thyme', 'Reed'])
    })

    it('carries a card anywhere in the grid, the rest moving into the places it opens', async () => {
      const { wrapper, state } = cards()
      const handle = button('Move Fern: drag, or press the arrow keys')
      mouse(handle, 'pointerdown', 20, 90)
      mouse(handle, 'pointermove', 125, 190)
      await nextTick()
      expect(wrapper.findAll('li').map((card) => card.element.style.transform)).toEqual([
        'translate(105px, 100px)',
        'translate(-110px)',
        'translate(-110px)',
        'translate(220px, -110px)',
        'translate(-110px)',
      ])
      // The room after a short last line is last, and it stops at the grid's edges.
      mouse(handle, 'pointermove', 900, 900)
      await nextTick()
      expect(wrapper.find('li').element.style.transform).toBe('translate(220px, 110px)')
      mouse(handle, 'pointerup', 900, 900)
      await nextTick()
      expect(titles(state)).toEqual(['Moss', 'Reed', 'Sage', 'Thyme', 'Fern'])
    })

    it('is picked up by what a card shows with a mouse, once it moves, and not by a finger', async () => {
      const { wrapper, state } = cards()
      const shown = wrapper.findAll('.kit-reorder-list__content')[0]?.element as HTMLElement
      const held = () => wrapper.find('.kit-reorder-list__row--held').exists()
      mouse(shown, 'pointerdown', 50, 50)
      mouse(shown, 'pointermove', 53, 50)
      await nextTick()
      expect(held()).toBe(false)
      mouse(shown, 'pointermove', 160, 50)
      await nextTick()
      expect(held()).toBe(true)
      mouse(shown, 'pointerup', 160, 50)
      await nextTick()
      expect(titles(state)).toEqual(['Moss', 'Fern', 'Reed', 'Sage', 'Thyme'])

      // A finger, another button, or a press let go off the card lifts nothing.
      mouse(shown, 'pointerdown', 50, 50, { pointerType: 'touch' })
      mouse(shown, 'pointermove', 160, 50, { pointerType: 'touch' })
      mouse(shown, 'pointerdown', 50, 50, { button: 2 })
      mouse(shown, 'pointermove', 160, 50)
      mouse(shown, 'pointerdown', 50, 50)
      mouse(shown, 'pointermove', 160, 50, { buttons: 0 })
      mouse(shown, 'pointermove', 170, 50)
      await nextTick()
      expect(held()).toBe(false)
    })

    it('leaves a press on a control in a card to the control', async () => {
      const { wrapper } = cards({}, { row: () => h('button', { class: 'crop' }, 'Crop') })
      const crop = wrapper.get('.crop').element
      mouse(crop, 'pointerdown', 50, 50)
      mouse(crop, 'pointermove', 160, 50)
      await nextTick()
      expect(wrapper.find('.kit-reorder-list__row--held').exists()).toBe(false)
    })

    it('puts a card back on Escape wherever focus is, and keeps the key from the page', async () => {
      const { wrapper, state } = cards()
      const shown = wrapper.findAll('.kit-reorder-list__content')[0]?.element as HTMLElement
      mouse(shown, 'pointerdown', 50, 50)
      mouse(shown, 'pointermove', 160, 50)
      const heard = vi.fn()
      document.addEventListener('keydown', heard)
      expect(key(document.body, 'Escape').defaultPrevented).toBe(true)
      expect(heard).not.toHaveBeenCalled()
      mouse(shown, 'pointerup', 160, 50)
      await nextTick()
      expect(titles(state)).toEqual(titles({ rows: five }))
      // With nothing in hand, Escape is the page's again.
      expect(key(document.body, 'Escape').defaultPrevented).toBe(false)
      expect(heard).toHaveBeenCalledOnce()
      document.removeEventListener('keydown', heard)
    })
  })
})
