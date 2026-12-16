import { afterEach, describe, expect, it } from 'vitest'
import { h, reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import KitCombobox from '../components/KitCombobox.vue'
import { axeFindings, field, openOptions, option, unmountKept } from './helpers'

afterEach(unmountKept)

const genres = [
  { value: 'fantasy', label: 'Fantasy', group: 'Fiction' },
  { value: 'mystery', label: 'Mystery', group: 'Fiction' },
  { value: 'history', label: 'History', group: 'Non-fiction' },
  { value: 7, label: 'Seventh shelf' },
]

describe('KitCombobox', () => {
  it('narrows the list as the person types, under each group’s heading', async () => {
    const { wrapper, state } = field(KitCombobox, null, { label: 'Genre' }, { options: genres })
    const input = wrapper.get('input')
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(await axeFindings(wrapper)).toEqual([])

    await input.trigger('click')
    await flushPromises()
    expect(openOptions()).toEqual(['Fantasy', 'Mystery', 'History', 'Seventh shelf'])
    expect(
      [...document.querySelectorAll('.kit-option-list__group-label')].map((g) =>
        g.textContent.trim(),
      ),
    ).toEqual(['Fiction', 'Non-fiction'])
    expect(await axeFindings(document.body)).toEqual([])

    await input.setValue('his')
    await flushPromises()
    expect(openOptions()).toEqual(['History'])

    await input.setValue('zzz')
    await flushPromises()
    expect(document.querySelector('.kit-option-list__empty')?.textContent.trim()).toBe(
      'Nothing matches',
    )

    await input.setValue('sev')
    await flushPromises()
    option('Seventh shelf').click()
    await flushPromises()
    expect(state.value).toBe(7)

    // Enter picks the first of what the typing leaves, the list narrowed by the box itself.
    await input.setValue('mys')
    await flushPromises()
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(state.value).toBe('mystery')
  })

  it('names as its active option only one that is still in the open list', async () => {
    const { wrapper } = field(KitCombobox, null, { label: 'Genre' }, { options: genres })
    const input = wrapper.get('input')
    await input.trigger('click')
    await flushPromises()
    await input.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    const active = input.attributes('aria-activedescendant')
    expect(active && document.getElementById(active)).toBeTruthy()

    await input.setValue('zzz')
    await flushPromises()
    const after = input.attributes('aria-activedescendant')
    expect(after === undefined || document.getElementById(after) !== null).toBe(true)
  })

  it('shows the chosen label in the box, and clears it when it may', async () => {
    const { wrapper, state } = field(
      KitCombobox,
      'mystery',
      { label: 'Genre', error: 'Not on this shelf.' },
      { options: genres, clearable: true },
    )
    await flushPromises()
    const input = wrapper.get('input')
    expect(input.element.value).toBe('Mystery')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('.kit-combobox__box').classes()).toContain('is-invalid')

    await wrapper.get('button[aria-label="Clear"]').trigger('click')
    expect(state.value).toBeNull()
    await flushPromises()
    expect(wrapper.find('button[aria-label="Clear"]').exists()).toBe(false)
  })

  it('offers no Clear button while it can’t be changed', async () => {
    const { wrapper } = field(
      KitCombobox,
      'mystery',
      { label: 'Genre' },
      { options: genres, clearable: true, disabled: true },
    )
    await flushPromises()
    expect(wrapper.find('button[aria-label="Clear"]').exists()).toBe(false)
  })

  it('shows several choices as chips, each with its own Remove button', async () => {
    const { wrapper, state } = field(
      KitCombobox,
      ['fantasy', 'history', 'gone'],
      { label: 'Genres' },
      { options: genres, multiple: true },
      { chip: ({ option: chosen }: { option: { label: string } }) => h('b', chosen.label) },
    )
    await flushPromises()
    expect(wrapper.findAll('.kit-chip').map((chip) => chip.text())).toEqual(['Fantasy', 'History'])
    expect(await axeFindings(wrapper)).toEqual([])

    await wrapper.get('button[aria-label="Remove Fantasy"]').trigger('click')
    expect(state.value).toEqual(['history', 'gone'])

    await wrapper.get('input').trigger('click')
    await flushPromises()
    option('Mystery').click()
    await flushPromises()
    expect(state.value).toEqual(['history', 'gone', 'mystery'])
  })

  it('shows a chip’s label when the app draws no chip of its own', async () => {
    const { wrapper } = field(
      KitCombobox,
      ['mystery'],
      { label: 'Genres' },
      { options: genres, multiple: true },
    )
    await flushPromises()
    expect(wrapper.get('.kit-chip__label').text()).toBe('Mystery')
  })

  it('draws each option through the app’s own slot', async () => {
    const { wrapper } = field(
      KitCombobox,
      null,
      { label: 'Genre' },
      { options: genres },
      { option: ({ option: shown }: { option: { label: string } }) => h('i', shown.label) },
    )
    await wrapper.get('input').trigger('click')
    await flushPromises()
    expect(option('Fantasy').querySelector('i')?.textContent).toBe('Fantasy')
  })
  it('hands the search to the app, shows what it gives back, and keeps a choice’s words', async () => {
    const searches: string[] = []
    // The app's own props, which it changes as its search answers.
    const app = reactive({
      options: genres.slice(0, 1),
      multiple: true,
      search: true,
      loading: true,
      onSearch: (text: string) => {
        searches.push(text)
      },
    })
    const { wrapper, state } = field(KitCombobox, ['fantasy'], { label: 'Genres' }, app)
    const input = wrapper.get('input')
    await input.trigger('click')
    await flushPromises()
    expect(
      document
        .querySelector('.kit-option-list__empty[role="option"][aria-disabled="true"]')
        ?.textContent.trim(),
    ).toBe('Searching…')
    // While nothing has come back yet, the list holds the waiting line alone.
    app.options = []
    await flushPromises()
    expect(await axeFindings(document.body)).toEqual([])
    app.options = genres.slice(0, 1)
    await flushPromises()
    await input.setValue('his')
    expect(searches.at(-1)).toBe('his')
    // The app hands back its results, which the list shows as they are, unfiltered.
    app.options = genres.slice(1, 3)
    app.loading = false
    await flushPromises()
    expect(openOptions()).toEqual(['Mystery', 'History'])
    // The chosen genre is no longer among the results, and its chip keeps its words.
    expect(wrapper.findAll('.kit-chip__label').map((chip) => chip.text())).toEqual(['Fantasy'])
    option('History').click()
    await flushPromises()
    expect(state.value).toEqual(['fantasy', 'history'])
  })

  it('highlights the first of each answer the app’s search gives, which Enter picks', async () => {
    const app = reactive({ options: genres.slice(0, 2), search: true })
    const { wrapper, state } = field(KitCombobox, null, { label: 'Genre' }, app)
    const input = wrapper.get('input')
    const active = () =>
      document.getElementById(input.attributes('aria-activedescendant') ?? '')?.textContent.trim()
    await input.trigger('click')
    await flushPromises()

    // One answer replaces another, never empty in between, as an app's search hands them back.
    await input.setValue('h')
    app.options = genres.slice(1, 3)
    await flushPromises()
    expect(openOptions()).toEqual(['Mystery', 'History'])
    expect(active()).toBe('Mystery')

    await input.setValue('hi')
    app.options = genres.slice(2, 4)
    await flushPromises()
    expect(active()).toBe('History')

    // The same answer handed back again leaves the highlight where the person moved it.
    await input.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(active()).toBe('Seventh shelf')
    app.options = genres.slice(2, 4)
    await flushPromises()
    expect(active()).toBe('Seventh shelf')

    await input.trigger('keydown', { key: 'ArrowUp' })
    await flushPromises()
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(state.value).toBe('history')
  })

  it('keeps its highlight as the pointer leaves the box, and Enter picks the first without one', async () => {
    const app = reactive({ options: genres.slice(1, 3), search: true })
    const { wrapper, state } = field(KitCombobox, null, { label: 'Genre' }, app)
    const input = wrapper.get('input')
    const active = () =>
      document.getElementById(input.attributes('aria-activedescendant') ?? '')?.textContent.trim()
    await input.setValue('h')
    await flushPromises()
    expect(active()).toBe('Mystery')

    // Reka lets go of its highlight as the pointer leaves its root, which holds the box, and the
    // box gives it back.
    const root = wrapper.get('.kit-combobox__root').element
    root.dispatchEvent(new Event('pointerleave'))
    await flushPromises()
    expect(active()).toBe('Mystery')
    expect(document.querySelector('[role="option"][data-highlighted]')?.textContent.trim()).toBe(
      'Mystery',
    )

    // Enter between the two, with none highlighted, still picks the first.
    root.dispatchEvent(new Event('pointerleave'))
    void input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(state.value).toBe('mystery')
  })

  it('counts its choices against its most, and holds the rest back once it is reached', async () => {
    const { wrapper, state } = field(
      KitCombobox,
      ['fantasy'],
      { label: 'Genres', hint: 'Two at most.' },
      { options: genres, multiple: true, max: 2 },
    )
    const input = wrapper.get('input')
    const count = wrapper.get('.kit-combobox__count')
    expect(count.text()).toBe('1 of 2 chosen')
    expect(input.attributes('aria-describedby')).toContain(String(count.attributes('id')))
    await input.trigger('click')
    await flushPromises()
    option('Mystery').click()
    await flushPromises()
    expect(state.value).toEqual(['fantasy', 'mystery'])
    expect(wrapper.get('.kit-combobox__count').text()).toBe(
      '2 of 2 chosen; remove one to choose another',
    )
    expect(option('History').getAttribute('data-disabled')).toBe('')
    expect(option('Fantasy').hasAttribute('data-disabled')).toBe(false)
  })
})
