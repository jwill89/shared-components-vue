import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { RouterLinkStub, mount } from '@vue/test-utils'
import KitLinkCard from '../components/KitLinkCard.vue'
import { axeFindings, kept, unmountKept } from './helpers'

afterEach(unmountKept)

describe('KitLinkCard', () => {
  it('is one link named by its title alone, the rest of the card read as text beside it', async () => {
    const wrapper = kept(
      mount(KitLinkCard, {
        props: {
          title: 'Winter raffle',
          href: '/raffles/winter',
          eyebrow: 'Raffle',
          description: 'Drawn on Sunday.',
        },
        slots: {
          media: () => h('img', { src: 'prize.png', alt: '' }),
          icon: () => h('svg', { 'data-icon': 'ticket' }),
          badge: () => h('span', { class: 'badge' }, 'Open'),
          default: () => h('p', '500 a ticket'),
          footer: () => 'See the prizes',
        },
        attachTo: document.body,
      }),
    )
    const links = wrapper.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]?.text()).toBe('Winter raffle')
    expect(links[0]?.attributes('href')).toBe('/raffles/winter')
    expect(wrapper.get('h2').text()).toBe('Winter raffle')
    expect(wrapper.text()).toContain('Raffle')
    for (const words of ['Drawn on Sunday.', 'Open', '500 a ticket', 'See the prizes']) {
      expect(wrapper.text()).toContain(words)
      expect(links[0]?.text()).not.toContain(words)
    }
    expect(wrapper.get('.kit-link-card__media img').attributes('src')).toBe('prize.png')
    expect(wrapper.get('[data-icon="ticket"]').element.closest('[aria-hidden="true"]')).toBeTruthy()
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('leads to a page of the app’s own through its RouterLink, or a plain link without one', () => {
    const to = { name: 'raffle', params: { id: 4 } }
    const routed = kept(
      mount(KitLinkCard, {
        props: { title: 'Winter raffle', to },
        global: { components: { RouterLink: RouterLinkStub } },
      }),
    )
    expect(routed.getComponent(RouterLinkStub).props('to')).toEqual(to)
    expect(routed.getComponent(RouterLinkStub).text()).toBe('Winter raffle')
    const plain = kept(mount(KitLinkCard, { props: { title: 'Winter raffle', to: '/raffles/4' } }))
    expect(plain.get('a').attributes('href')).toBe('/raffles/4')
  })

  it('puts the app’s attributes on the link, its class on the card, and its heading at its level', () => {
    const wrapper = kept(
      mount(KitLinkCard, {
        props: { title: 'The archive', href: 'https://archive.example', level: 3 },
        attrs: { class: 'wide', target: '_blank', rel: 'noopener' },
      }),
    )
    expect(wrapper.get('article').classes()).toContain('wide')
    expect(wrapper.get('a').attributes('target')).toBe('_blank')
    expect(wrapper.get('a').classes()).not.toContain('wide')
    expect(wrapper.find('h3').exists()).toBe(true)
  })

  it('draws no empty box for what it isn’t given', () => {
    const wrapper = kept(
      mount(KitLinkCard, {
        props: { title: 'The archive', href: '/archive' },
        slots: { media: () => undefined },
      }),
    )
    for (const part of ['media', 'icon', 'eyebrow', 'description', 'details', 'footer']) {
      expect(wrapper.find(`.kit-link-card__${part}`).exists()).toBe(false)
    }
  })
})
