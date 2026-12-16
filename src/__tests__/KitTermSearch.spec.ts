import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import KitTermSearch from '../components/KitTermSearch.vue'
import { announce } from '../composables/useAnnouncer'
import { axeFindings, field, kept, openOptions, unmountKept } from './helpers'

vi.mock(import('../composables/useAnnouncer'), async (original) => ({
  ...(await original()),
  announce: vi.fn(),
}))

afterEach(unmountKept)
beforeEach(() => {
  vi.mocked(announce).mockClear()
})

const tags = ['animal', 'anchor', 'night', 'nightfall'].map((name) => ({
  value: name,
  label: name,
}))

/**
 * A search box in a KitFormField, its page answering each search a moment later, as a server
 * does, with the tags that start with what was typed, and a leading "-" as a tag left out, as
 * the Gallery's does.
 */
function search(value: string[] = [], props: Record<string, unknown> = {}, slots = {}) {
  const page = reactive({
    options: [] as { value: string; label: string; group?: string }[],
    searches: [] as string[],
    submits: 0,
  })
  const answer = (text: string): void => {
    page.searches.push(text)
    const leftOut = text.startsWith('-')
    const typed = text.replace(/^-/, '').trim()
    setTimeout(() => {
      page.options = tags
        .filter((tag) => typed !== '' && tag.value.startsWith(typed))
        .map((tag) => (leftOut ? { value: `-${tag.value}`, label: `-${tag.label}` } : tag))
    })
  }
  const { wrapper, state } = field(
    KitTermSearch,
    value,
    { label: 'Tags' },
    {
      get options() {
        return page.options
      },
      onSearch: answer,
      onSubmit: () => page.submits++,
      ...props,
    },
    slots,
  )
  const input = wrapper.get('input')
  const active = (): string | undefined =>
    document.getElementById(input.attributes('aria-activedescendant') ?? '')?.textContent.trim() ??
    undefined
  const chips = (): string[] =>
    wrapper.findAll('.kit-term-search__chip .kit-chip__label').map((chip) => chip.text())
  return { wrapper, state, page, input, active, chips }
}

/** Types into the box and waits for the page's answer to be drawn. */
async function type(input: ReturnType<typeof search>['input'], text: string): Promise<void> {
  await input.setValue(text)
  await new Promise((resolve) => setTimeout(resolve))
  await flushPromises()
}

async function press(input: ReturnType<typeof search>['input'], key: string): Promise<void> {
  await input.trigger('keydown', { key })
  await flushPromises()
}

describe('KitTermSearch', () => {
  it('offers no choice in an empty box, and its label names the box', async () => {
    const { wrapper, input, page, active } = search()
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    await input.trigger('focus')
    await press(input, 'ArrowDown')
    expect(openOptions()).toEqual([])
    expect(active()).toBeUndefined()
    // Nothing is chosen, so there is nothing to search for yet.
    await press(input, 'Enter')
    expect(page.submits).toBe(0)
    const submit = wrapper.findAll('button').find((b) => b.text() === 'Search')
    expect(submit?.attributes('disabled')).toBeDefined()
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('shows what the page finds, highlights the first of each answer, and Enter picks it', async () => {
    const { input, page, state, active, chips } = search()
    await type(input, 'an')
    expect(page.searches.at(-1)).toBe('an')
    expect(openOptions()).toEqual(['animal', 'anchor'])
    expect(active()).toBe('animal')
    expect(await axeFindings(document.body)).toEqual([])

    await press(input, 'Enter')
    expect(state.value).toEqual(['animal'])
    expect(chips()).toEqual(['animal'])
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(openOptions()).toEqual([])
    expect(announce).toHaveBeenCalledWith('animal added.', 'polite')
    // A pick is no search: Enter emptied the box as it picked.
    expect(page.submits).toBe(0)

    // One answer replaces another, never empty in between, and its first is highlighted.
    await type(input, 'n')
    expect(active()).toBe('night')
    await type(input, 'nightf')
    expect(active()).toBe('nightfall')
    await press(input, 'Enter')
    expect(state.value).toEqual(['animal', 'nightfall'])
  })

  it('keeps its highlight as the pointer leaves the box, so Enter still picks', async () => {
    const { wrapper, input, state, active } = search()
    await type(input, 'an')
    expect(active()).toBe('animal')
    // Reka lets go of its highlight as the pointer leaves its root, which holds the box.
    await wrapper.get('.kit-term-search__root').trigger('pointerleave')
    await flushPromises()
    expect(active()).toBe('animal')
    expect(document.querySelector('[role="option"][data-highlighted]')?.textContent.trim()).toBe(
      'animal',
    )
    await press(input, 'Enter')
    expect(state.value).toEqual(['animal'])
  })

  it('picks the list’s first option by Enter wherever Reka has none highlighted', async () => {
    const { wrapper, input, state } = search()
    await type(input, 'ni')
    expect(openOptions()).toEqual(['night', 'nightfall'])
    // Reka picks only an option it has highlighted, so Enter with the list open and none
    // highlighted, however it comes about, would pick nothing. The pointer leaving the box lets go
    // of the highlight at once, and the box gives it back a moment later: Enter falls between.
    void wrapper.get('.kit-term-search__root').trigger('pointerleave')
    void input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(state.value).toEqual(['night'])
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('shows the page’s options under their groups, and adds a term chosen already only once', async () => {
    const { input, page, state, chips, active } = search(['night'])
    await type(input, 'ni')
    page.options = [
      { value: 'night', label: 'night', group: 'Time' },
      { value: 'nightfall', label: 'nightfall', group: 'Time' },
      { value: 'animal', label: 'animal', group: 'Living' },
    ]
    await flushPromises()
    expect(
      [...document.querySelectorAll('.kit-option-list__group-label')].map((g) =>
        g.textContent.trim(),
      ),
    ).toEqual(['Time', 'Living'])
    expect(active()).toBe('night')
    expect(await axeFindings(document.body)).toEqual([])
    // The page offered a term already chosen: Enter takes it, empties the box, and adds nothing.
    await press(input, 'Enter')
    expect(state.value).toEqual(['night'])
    expect(chips()).toEqual(['night'])
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(announce).not.toHaveBeenCalled()
  })

  it('keeps the page’s own values, such as a term left out', async () => {
    const { input, state, chips } = search()
    await type(input, '-ni')
    expect(openOptions()).toEqual(['-night', '-nightfall'])
    await press(input, 'Enter')
    expect(state.value).toEqual(['-night'])
    expect(chips()).toEqual(['-night'])
  })

  it('runs the search from an empty box, by Enter or its Search button', async () => {
    const { wrapper, input, page } = search(['animal'])
    await press(input, 'Enter')
    expect(page.submits).toBe(1)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Search')
      ?.trigger('click')
    expect(page.submits).toBe(2)
    // With a term typed and nothing found, Enter neither picks nor searches.
    await type(input, 'zzz')
    expect(document.querySelector('.kit-option-list__empty')?.textContent.trim()).toBe(
      'Nothing matches',
    )
    await press(input, 'Enter')
    expect(page.submits).toBe(2)
  })

  it('stands alone given no-submit: each pick and removal is the page’s to act on', async () => {
    const { wrapper, input, page, state, chips } = search(['anchor'], { noSubmit: true })
    expect(wrapper.findAll('button').map((button) => button.attributes('aria-label'))).toEqual([
      'Remove anchor',
    ])
    expect(wrapper.get('.kit-term-search__box').classes()).toContain('kit-term-search__box--alone')
    // There is no search to run, so Enter in an empty box does nothing, chips or none.
    await press(input, 'Enter')
    expect(page.submits).toBe(0)
    expect(state.value).toEqual(['anchor'])
    // A pick is still Enter on the first of an answer, and changes the model alone.
    await type(input, 'ni')
    await press(input, 'Enter')
    expect(state.value).toEqual(['anchor', 'night'])
    expect(chips()).toEqual(['anchor', 'night'])
    expect(page.submits).toBe(0)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('removes the last chip by Backspace in an empty box, and any by its own button', async () => {
    // Values the page restored from the address, which no answer has held, show as themselves.
    const { wrapper, input, state, chips } = search(['animal', '-night', 'anchor'])
    expect(chips()).toEqual(['animal', '-night', 'anchor'])
    await type(input, 'x')
    await press(input, 'Backspace')
    expect(state.value).toEqual(['animal', '-night', 'anchor'])
    await type(input, '')
    await press(input, 'Backspace')
    expect(state.value).toEqual(['animal', '-night'])
    expect(announce).toHaveBeenCalledWith('anchor removed.', 'polite')

    const remove = wrapper.get('button[aria-label="Remove animal"]')
    await remove.trigger('click')
    expect(state.value).toEqual(['-night'])
    expect(document.activeElement).toBe(input.element)
  })

  it('draws chips and options through the page’s slots, and its buttons after Search', async () => {
    const { wrapper, input } = search(
      ['-night'],
      {
        chipClass: (option: { value: string }) => (option.value.startsWith('-') ? 'left-out' : ''),
      },
      {
        chip: ({ option }: { option: { label: string } }) => h('s', option.label),
        option: ({ option }: { option: { label: string } }) => h('em', option.label),
        actions: () => h('button', { type: 'button' }, 'Untagged'),
      },
    )
    const chip = wrapper.get('.kit-term-search__chip')
    expect(chip.classes()).toContain('left-out')
    expect(chip.get('s').text()).toBe('-night')
    const words = wrapper.findAll('button').map((b) => b.text() || b.attributes('aria-label'))
    expect(words).toEqual(['Remove -night', 'Search', 'Untagged'])
    await type(input, 'an')
    expect(document.querySelector('[role="option"] em')?.textContent).toBe('animal')
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('says it is searching while the page’s search runs', async () => {
    const { input, page, state } = search([], { loading: true })
    await type(input, 'an')
    page.options = []
    await flushPromises()
    // A list holds only options, so the line is one that can't be chosen, and Enter passes it.
    expect(
      document
        .querySelector('.kit-option-list__empty[role="option"][aria-disabled="true"]')
        ?.textContent.trim(),
    ).toBe('Searching…')
    expect(await axeFindings(document.body)).toEqual([])
    await press(input, 'Enter')
    expect(state.value).toEqual([])
  })

  it('is named by its label where no form field names it', async () => {
    const wrapper = kept(
      mount(KitTermSearch, {
        props: { modelValue: [], options: [], label: 'Search tags' },
        attachTo: document.body,
      }),
    )
    await nextTick()
    expect(wrapper.get('input').attributes('aria-label')).toBe('Search tags')
    expect(await axeFindings(wrapper)).toEqual([])
  })
})
