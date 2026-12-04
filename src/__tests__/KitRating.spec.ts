import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { RadioGroupRoot } from 'reka-ui'
import KitRating from '../components/KitRating.vue'
import { axeFindings, field, unmountKept } from './helpers'

afterEach(unmountKept)

/** Waits out the turn after an arrow key, when the group chooses the answer focus reached. */
async function afterTheKey(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('KitRating', () => {
  it('is a radio group named by its caption: No rating, then a star a step, each named in words', async () => {
    const { wrapper } = field(KitRating, 3, { label: 'Rating', group: true, hint: 'Yours.' })
    await flushPromises()
    const caption = wrapper.get('.kit-form-field__label')
    const group = wrapper.get('[role="radiogroup"]')
    expect(group.attributes('aria-labelledby')).toBe(caption.attributes('id'))
    expect(group.attributes('aria-describedby')).toContain(
      String(wrapper.get('.kit-form-field__hint').attributes('id')),
    )
    const radios = group.findAll('[role="radio"]')
    const names = radios.map((radio) =>
      wrapper.get(`[id="${String(radio.attributes('aria-labelledby'))}"]`).text(),
    )
    expect(names).toEqual(['No rating', '1 star', '2 stars', '3 stars', '4 stars', '5 stars'])
    expect(radios.map((radio) => radio.attributes('aria-checked'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
      'false',
    ])
    // The stars up to the rating are filled; the rest only outlined, never by color alone.
    expect(
      wrapper
        .findAll('.kit-rating__star [data-glyph]')
        .map((glyph) => glyph.attributes('data-glyph')),
    ).toEqual(['star', 'star', 'star', 'star-outline', 'star-outline'])
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('takes a star pressed, and No rating by a press on its words', async () => {
    const { wrapper, state } = field(KitRating, 0, { label: 'Rating', group: true })
    await flushPromises()
    const radios = wrapper.findAll('[role="radio"]')
    expect(radios[0]?.attributes('aria-checked')).toBe('true')
    await radios[4]?.trigger('click')
    expect(state.value).toBe(4)
    await nextTick()
    expect(wrapper.findAll('.kit-rating__star.is-lit')).toHaveLength(4)
    await wrapper.get(`[for="${String(radios[0]?.attributes('id'))}"]`).trigger('click')
    expect(state.value).toBe(0)
    await nextTick()
    expect(wrapper.findAll('.kit-rating__star.is-lit')).toHaveLength(0)
  })

  it('takes the answer an arrow key moves to, however briefly the key is held', async () => {
    const { wrapper, state } = field(KitRating, 2, { label: 'Rating', group: true })
    await flushPromises()
    const radios = wrapper.findAll<HTMLElement>('[role="radio"]')
    radios[3]?.element.focus()
    await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'ArrowRight' })
    await afterTheKey()
    expect(state.value).toBe(3)
  })

  it('chooses nothing for a key that is no arrow', async () => {
    const { wrapper, state } = field(KitRating, 2, { label: 'Rating', group: true })
    await flushPromises()
    wrapper.findAll<HTMLElement>('[role="radio"]')[5]?.element.focus()
    await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'a' })
    await afterTheKey()
    expect(state.value).toBe(2)
  })

  it('chooses nothing when an arrow key leaves the focus off its answers', async () => {
    const { wrapper, state } = field(KitRating, 2, { label: 'Rating', group: true })
    await flushPromises()
    const group = wrapper.get('[role="radiogroup"]')
    const elsewhere = document.createElement('button')
    elsewhere.id = 'elsewhere'
    document.body.append(elsewhere)
    elsewhere.focus()
    await group.trigger('keydown', { key: 'ArrowLeft' })
    await afterTheKey()
    expect(state.value).toBe(2)
    elsewhere.blur()
    await group.trigger('keydown', { key: 'ArrowLeft' })
    await afterTheKey()
    expect(state.value).toBe(2)
  })

  it('takes only a whole number of stars it gives, and names its answers without an id given', async () => {
    const { wrapper, state } = field(
      KitRating,
      2,
      { label: 'Rating', group: true },
      { id: undefined },
    )
    await flushPromises()
    const group = wrapper.get('[role="radiogroup"]')
    const groupId = String(group.attributes('id'))
    expect(groupId).not.toBe('')
    expect(
      group
        .findAll('[role="radio"]')
        .every((radio) => radio.attributes('id')?.startsWith(`${groupId}-`)),
    ).toBe(true)
    const root = wrapper.getComponent(RadioGroupRoot)
    for (const stray of [6, -1, 2.5, '3', null]) {
      root.vm.$emit('update:modelValue', stray)
    }
    expect(state.value).toBe(2)
    root.vm.$emit('update:modelValue', 5)
    expect(state.value).toBe(5)
  })

  it('chooses nothing while disabled, and marks the group when in error', async () => {
    const disabled = field(KitRating, 2, { label: 'Rating', group: true }, { disabled: true })
    await flushPromises()
    disabled.wrapper.findAll<HTMLElement>('[role="radio"]')[3]?.element.focus()
    await disabled.wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'ArrowRight' })
    await afterTheKey()
    expect(disabled.state.value).toBe(2)
    expect(disabled.wrapper.get('.kit-rating').classes()).toContain('is-disabled')

    const wrong = field(KitRating, 0, { label: 'Rating', group: true, error: 'Rate it first.' })
    await flushPromises()
    expect(wrong.wrapper.get('[role="radiogroup"]').attributes('aria-invalid')).toBe('true')
    expect(await axeFindings(wrong.wrapper)).toEqual([])
  })

  it('gives as many stars as `max`, in the app’s words, and draws the app’s own star', async () => {
    const { wrapper, state } = field(
      KitRating,
      2,
      { label: 'Score', group: true },
      { max: 3, noneLabel: 'Unscored', starLabel: (stars: number) => `${String(stars)} of 3` },
      { star: ({ lit }: { lit: boolean }) => h('i', { class: lit ? 'own lit' : 'own' }) },
    )
    await flushPromises()
    const radios = wrapper.findAll('[role="radio"]')
    expect(
      radios.map((radio) =>
        wrapper.get(`[id="${String(radio.attributes('aria-labelledby'))}"]`).text(),
      ),
    ).toEqual(['Unscored', '1 of 3', '2 of 3', '3 of 3'])
    expect(wrapper.findAll('.own')).toHaveLength(3)
    expect(wrapper.findAll('.own.lit')).toHaveLength(2)
    expect(wrapper.find('[data-glyph]').exists()).toBe(false)
    await radios[3]?.trigger('click')
    expect(state.value).toBe(3)
  })
})
