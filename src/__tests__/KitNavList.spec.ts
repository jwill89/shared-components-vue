import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import KitButton from '../components/KitButton.vue'
import KitMenu from '../components/KitMenu.vue'
import KitMenuItem from '../components/KitMenuItem.vue'
import KitNavList from '../components/KitNavList.vue'
import { soon } from '../../shared/test/web/wait.js'
import { axeFindings, kept, unmountKept } from './helpers'

afterEach(unmountKept)

const sections = [
  { label: 'Profile', to: '/settings/profile', group: 'You' },
  { label: 'Passkeys', to: '/settings/passkeys', group: 'You', current: true },
  { label: 'Members', to: '/settings/members', group: 'Server' },
  { label: 'Roles', to: '/settings/roles', group: 'Server' },
]

/** A stand-in for Vue Router's router: the page on screen, and the path each link leads to. */
function stubRouter(path: string) {
  const currentRoute = ref({ path })
  return {
    currentRoute,
    resolve(to: string | object): { path: string } {
      if (typeof to !== 'string') {
        throw new Error('No route by that name.')
      }
      return { path: to }
    },
  }
}

const serverPages = [
  { label: 'Overview', to: '/servers/1', exact: true },
  { label: 'Tickets', to: '/servers/1/tickets', group: 'Support' },
  { label: 'Answers', to: '/servers/1/tickets/answers', group: 'Support' },
  { label: 'Roles', to: '/servers/1/roles', group: 'Setup' },
  { label: 'Gone', to: { name: 'gone' }, group: 'Setup' },
]

/** The console's list in an app with Vue Router, on `path`. */
function routed(path: string, props: Record<string, unknown> = {}) {
  const router = stubRouter(path)
  const wrapper = kept(
    mount(KitNavList, {
      props: { label: 'Server', items: serverPages, foldable: true, ...props },
      global: { components: { RouterLink }, config: { globalProperties: { $router: router } } },
      attachTo: document.body,
    }),
  )
  return { wrapper, router }
}

function marks(wrapper: ReturnType<typeof routed>['wrapper']): (string | undefined)[] {
  return wrapper.findAll('a').map((link) => link.attributes('aria-current'))
}

function heading(wrapper: ReturnType<typeof routed>['wrapper'], words: string) {
  const found = wrapper.findAll('.kit-nav-list__fold').find((fold) => fold.text().startsWith(words))
  if (!found) {
    throw new Error(`No heading ${words}.`)
  }
  return found
}

/** A stand-in for Vue Router's RouterLink, registered as an app with the router has it. */
const RouterLink = defineComponent({
  props: { to: { type: [String, Object], required: true } },
  setup:
    (props, { slots }) =>
    () =>
      h(
        'a',
        {
          href: `#router${typeof props.to === 'string' ? props.to : JSON.stringify(props.to)}`,
          'data-router': '',
        },
        slots.default?.(),
      ),
})

describe('KitNavList', () => {
  it('is a navigation of links, the page on screen marked current, with nothing axe finds', async () => {
    const wrapper = kept(
      mount(KitNavList, {
        props: { label: 'Settings', items: sections },
        slots: {
          icon: ({ item }: { item: { label: string } }) => h('svg', { 'data-icon': item.label }),
        },
        attachTo: document.body,
      }),
    )
    const nav = wrapper.get('nav')
    expect(nav.attributes('aria-label')).toBe('Settings')
    const links = nav.findAll('a')
    expect(links.map((link) => link.text())).toEqual(['Profile', 'Passkeys', 'Members', 'Roles'])
    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/settings/profile',
      '/settings/passkeys',
      '/settings/members',
      '/settings/roles',
    ])
    expect(links.map((link) => link.attributes('aria-current'))).toEqual([
      undefined,
      'page',
      undefined,
      undefined,
    ])
    // Each heading names the list under it.
    const lists = nav.findAll('ul')
    expect(
      lists.map((list) => nav.get(`[id="${String(list.attributes('aria-labelledby'))}"]`).text()),
    ).toEqual(['You', 'Server'])
    expect(wrapper.find('[data-icon="Roles"]').exists()).toBe(true)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('folds a group away by its heading, the one holding the page on screen open', async () => {
    const wrapper = kept(
      mount(KitNavList, {
        props: { label: 'Settings', items: sections, foldable: true },
        attachTo: document.body,
      }),
    )
    const [you, server] = wrapper.findAll('.kit-nav-list__fold')
    // Each heading is drawn once: as its button, never a second time in words.
    expect(wrapper.findAll('.kit-nav-list__heading').map((heading) => heading.text())).toEqual([
      'You',
      'Server',
    ])
    expect(you?.attributes('aria-expanded')).toBe('true')
    expect(server?.attributes('aria-expanded')).toBe('false')
    const serverList = wrapper.get(`[id="${String(server?.attributes('aria-controls'))}"]`)
    expect(serverList.isVisible()).toBe(false)
    await server?.trigger('click')
    expect(server?.attributes('aria-expanded')).toBe('true')
    expect(serverList.isVisible()).toBe(true)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('opens and closes behind its button on a phone, which names it and the page on screen', async () => {
    const wrapper = kept(mount(KitNavList, { props: { label: 'Settings', items: sections } }))
    const toggle = wrapper.get('.kit-nav-list__toggle')
    expect(toggle.text().replace(/\s+/g, ' ')).toBe('Settings Passkeys')
    expect(toggle.attributes('aria-controls')).toBe(
      wrapper.get('.kit-nav-list__body').attributes('id'),
    )
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.classes()).toContain('is-open')
  })

  it('keeps a link with no heading in its own place among the groups', () => {
    const wrapper = kept(
      mount(KitNavList, {
        props: {
          label: 'Server',
          foldable: true,
          items: [
            { label: 'Overview', to: '/1', current: true },
            { label: 'Tickets', to: '/1/tickets', group: 'Support' },
            { label: 'Roles', to: '/1/roles', group: 'Setup' },
            { label: 'Answers', to: '/1/answers', group: 'Support' },
            { label: 'Activity', to: '/1/activity' },
            { label: 'Log', to: '/1/log' },
          ],
        },
      }),
    )
    const runs = wrapper
      .findAll('.kit-nav-list__run')
      .map((run) => run.findAll('a').map((link) => link.text()))
    expect(runs).toEqual([['Overview'], ['Tickets', 'Answers'], ['Roles'], ['Activity', 'Log']])
  })

  it('draws the app’s chevron on its button and each heading', () => {
    const wrapper = kept(
      mount(KitNavList, {
        props: { label: 'Settings', items: sections, foldable: true },
        slots: { chevron: () => h('svg', { 'data-icon': 'chevron' }) },
      }),
    )
    const chevrons = wrapper.findAll('.kit-nav-list__chevron')
    expect(chevrons).toHaveLength(3)
    for (const chevron of chevrons) {
      expect(chevron.attributes('aria-hidden')).toBe('true')
      expect(chevron.find('[data-icon="chevron"]').exists()).toBe(true)
    }
  })

  it('folds behind its button below the width the app gives, as the window changes', async () => {
    const lists: { query: string; matches: boolean; listeners: Set<() => void> }[] = []
    vi.stubGlobal('matchMedia', (query: string) => {
      const list = { query, matches: query.includes('56rem'), listeners: new Set<() => void>() }
      lists.push(list)
      return {
        get matches() {
          return list.matches
        },
        addEventListener: (_: string, listen: () => void) => list.listeners.add(listen),
        removeEventListener: (_: string, listen: () => void) => list.listeners.delete(listen),
      }
    })
    try {
      // Unmounted here, to see it stop listening.
      const wrapper = mount(KitNavList, {
        props: { label: 'Settings', items: sections, foldBelow: '56rem' },
      })
      expect(lists[0]?.query).toBe('(width < 56rem)')
      expect(wrapper.classes()).toContain('is-narrow')

      // The window grows past it.
      const first = lists[0]!
      first.matches = false
      first.listeners.forEach((listen) => {
        listen()
      })
      await nextTick()
      expect(wrapper.classes()).not.toContain('is-narrow')

      await wrapper.setProps({ foldBelow: '30rem' })
      expect(first.listeners.size).toBe(0)
      expect(lists[1]?.query).toBe('(width < 30rem)')
      wrapper.unmount()
      expect(lists[1]?.listeners.size).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('lays its links in a row with no button, and links through RouterLink where there is one', () => {
    const wrapper = kept(
      mount(KitNavList, {
        props: { label: 'This book', items: sections.slice(0, 2), horizontal: true },
        global: { components: { RouterLink } },
      }),
    )
    expect(wrapper.find('.kit-nav-list__toggle').exists()).toBe(false)
    expect(wrapper.classes()).toContain('is-horizontal')
    expect(wrapper.findAll('a[data-router]').map((link) => link.attributes('href'))).toEqual([
      '#router/settings/profile',
      '#router/settings/passkeys',
    ])
  })

  it('finds the page on screen through the app’s router, or the deepest link holding it', async () => {
    const { wrapper, router } = routed('/servers/1/tickets/42')
    // Tickets holds a ticket's page; the overview, `exact`, is marked on its own page alone.
    expect(marks(wrapper)).toEqual([undefined, 'true', undefined, undefined, undefined])
    expect(heading(wrapper, 'Support').attributes('aria-expanded')).toBe('true')
    expect(heading(wrapper, 'Setup').attributes('aria-expanded')).toBe('false')
    expect(await axeFindings(wrapper)).toEqual([])

    router.currentRoute.value = { path: '/servers/1/tickets/answers' }
    await nextTick()
    expect(marks(wrapper)).toEqual([undefined, undefined, 'page', undefined, undefined])

    router.currentRoute.value = { path: '/servers/1' }
    await nextTick()
    expect(marks(wrapper)).toEqual(['page', undefined, undefined, undefined, undefined])
  })

  it('opens the heading a move leads into, and folds the phone’s list once a page is chosen', async () => {
    const { wrapper, router } = routed('/servers/1')
    const toggle = wrapper.get('.kit-nav-list__toggle')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')

    router.currentRoute.value = { path: '/servers/1/roles' }
    await nextTick()
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.text().replace(/\s+/g, ' ')).toBe('Server Roles')
    expect(heading(wrapper, 'Setup').attributes('aria-expanded')).toBe('true')
    expect(marks(wrapper).at(-2)).toBe('page')
  })

  it('marks a folded heading holding the page on screen, and is described as holding it', async () => {
    const { wrapper } = routed('/servers/1/tickets')
    const support = heading(wrapper, 'Support')
    expect(support.classes()).not.toContain('is-holding')
    await support.trigger('click')
    expect(support.classes()).toContain('is-holding')
    // Its name stays its words; what it holds is its description.
    expect(support.text()).toBe('Support')
    const described = document.getElementById(support.attributes('aria-describedby') ?? '')
    expect(described?.textContent).toBe('holds the page on screen')
    expect(await axeFindings(wrapper)).toEqual([])
    await support.trigger('click')
    expect(support.attributes('aria-describedby')).toBeUndefined()
  })

  it('keeps the headings open in this browser under `remember`', async () => {
    localStorage.setItem('kit-nav-list:server', JSON.stringify(['Setup', 7]))
    const { wrapper } = routed('/servers/1', { remember: 'server' })
    expect(heading(wrapper, 'Setup').attributes('aria-expanded')).toBe('true')
    await heading(wrapper, 'Support').trigger('click')
    expect(JSON.parse(localStorage.getItem('kit-nav-list:server') ?? '')).toEqual([
      'Setup',
      'Support',
    ])

    const { wrapper: again } = routed('/servers/1', { remember: 'server' })
    expect(heading(again, 'Support').attributes('aria-expanded')).toBe('true')
    localStorage.removeItem('kit-nav-list:server')
  })

  it('folds and opens for this visit alone where the browser keeps nothing', async () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage is off.')
    })
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage is off.')
    })
    try {
      const { wrapper } = routed('/servers/1', { remember: 'server' })
      const setup = heading(wrapper, 'Setup')
      expect(setup.attributes('aria-expanded')).toBe('false')
      await setup.trigger('click')
      expect(setup.attributes('aria-expanded')).toBe('true')
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })
})

describe('links in menus and buttons', () => {
  it('makes a menu item a link to where it leads, through RouterLink where there is one', async () => {
    const wrapper = kept(
      mount(KitMenu, {
        props: { label: 'Shelf actions' },
        slots: {
          default: () => [
            h(KitMenuItem, { to: '/shelves/3' }, () => 'Open the shelf'),
            h(KitMenuItem, { href: 'https://example.test/help' }, () => 'Help'),
            h(KitMenuItem, null, () => 'Rename'),
          ],
        },
        global: { components: { RouterLink } },
        attachTo: document.body,
      }),
    )
    await nextTick()
    const trigger = wrapper.get<HTMLButtonElement>('button').element
    trigger.focus()
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    await soon(() => {
      if (!document.querySelector('[role="menu"]')) {
        throw new Error('No menu is open.')
      }
    })
    const items = [...document.querySelectorAll('[role="menuitem"]')]
    expect(items.map((item) => item.tagName)).toEqual(['A', 'A', 'DIV'])
    expect(items.map((item) => item.getAttribute('href'))).toEqual([
      '#router/shelves/3',
      'https://example.test/help',
      null,
    ])
    expect(await axeFindings(document.body)).toEqual([])
  })

  it('makes a button a link to a page of the app’s own, and draws it small or large', () => {
    const link = kept(mount(KitButton, { props: { to: '/loans' }, slots: { default: 'Loans' } }))
    expect(link.element.tagName).toBe('A')
    expect(link.attributes('href')).toBe('/loans')

    const small = kept(mount(KitButton, { props: { size: 'small' }, slots: { default: 'Edit' } }))
    expect(small.classes()).toContain('kit-button--small')
    const large = kept(mount(KitButton, { props: { size: 'large' }, slots: { default: 'Serve' } }))
    expect(large.classes()).toContain('kit-button--large')
  })
})
