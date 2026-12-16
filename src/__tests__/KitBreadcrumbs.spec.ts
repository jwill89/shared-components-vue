import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import KitBreadcrumbs from '../components/KitBreadcrumbs.vue'
import { axeFindings, kept, unmountKept } from './helpers'

afterEach(unmountKept)

const crumbs = [
  { label: 'Media', to: '/media' },
  { label: 'Search: dunes', to: { name: 'media', query: { q: 'dunes' } } },
]

/** A stand-in for Vue Router's RouterLink, registered on the app as the router registers it. */
const RouterLink = defineComponent({
  props: { to: { type: [String, Object], required: true } },
  setup:
    (props, { slots }) =>
    () =>
      h('a', { href: '#router', 'data-to': JSON.stringify(props.to) }, slots.default?.()),
})

describe('KitBreadcrumbs', () => {
  it('draws the trail alone, a named navigation of links in order, with nothing axe finds', async () => {
    // Drawn alone, as over a page whose picture leads it, with no title of its own on show.
    const wrapper = kept(
      mount(KitBreadcrumbs, {
        props: { crumbs },
        global: { components: { RouterLink } },
        attachTo: document.body,
      }),
    )
    const trail = wrapper.get('nav')
    expect(trail.attributes('aria-label')).toBe('Breadcrumb')
    expect(trail.find('ol').exists()).toBe(true)
    const links = trail.findAll('li a')
    expect(links.map((link) => link.text())).toEqual(['Media', 'Search: dunes'])
    expect(links[1]?.attributes('data-to')).toBe('{"name":"media","query":{"q":"dunes"}}')
    // A separator between each two crumbs, none after the last, which nothing follows; a screen
    // reader hears none of them.
    const separators = trail.findAll('.kit-breadcrumbs__separator')
    expect(separators).toHaveLength(1)
    expect(trail.findAll('li').at(-1)?.find('.kit-breadcrumbs__separator').exists()).toBe(false)
    for (const separator of separators) {
      expect(separator.text()).toBe('/')
      expect(separator.attributes('aria-hidden')).toBe('true')
    }
    expect(trail.text().trim().endsWith('/')).toBe(false)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('makes plain links of its crumbs in an app without Vue Router', () => {
    const wrapper = kept(mount(KitBreadcrumbs, { props: { crumbs } }))
    const links = wrapper.findAll('a')
    expect(links[0]?.attributes('href')).toBe('/media')
    // A route object means nothing without a router, so that crumb is no link to anywhere.
    expect(links[1]?.attributes('href')).toBeUndefined()
  })

  it('takes a name of its own, and draws nothing with no crumbs', () => {
    const named = kept(mount(KitBreadcrumbs, { props: { crumbs, label: 'Where this came from' } }))
    expect(named.get('nav').attributes('aria-label')).toBe('Where this came from')

    const empty = kept(mount(KitBreadcrumbs, { props: { crumbs: [] } }))
    expect(empty.find('nav').exists()).toBe(false)
  })

  it('draws the app’s icon before a crumb’s words, which alone name its link', async () => {
    const wrapper = kept(
      mount(KitBreadcrumbs, {
        props: { crumbs },
        slots: {
          'crumb-icon': ({ index }: { index: number }) =>
            index === 0 ? h('svg', { 'data-icon': 'images' }) : undefined,
        },
        attachTo: document.body,
      }),
    )
    const links = wrapper.findAll('a')
    const icon = links[0]?.get('.kit-breadcrumbs__icon')
    expect(icon?.attributes('aria-hidden')).toBe('true')
    expect(icon?.find('svg[data-icon="images"]').exists()).toBe(true)
    expect(links[0]?.text()).toBe('Media')
    expect(links[1]?.find('.kit-breadcrumbs__icon').exists()).toBe(false)
    expect(await axeFindings(wrapper)).toEqual([])
  })
})
