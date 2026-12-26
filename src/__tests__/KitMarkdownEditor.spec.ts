import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { Extension, type Editor } from '@tiptap/core'
import KitMarkdownEditor from '../editor/KitMarkdownEditor.vue'
import type { KitDiscordSuggestion } from '../editor/suggest'
import { soon } from '../../shared/test/web/wait.js'
import { axeFindings, field, kept, unmountKept } from './helpers'

afterEach(unmountKept)

/** An editor in a `group` field, as a page puts one. */
async function editor(
  value: string,
  props: Record<string, unknown> = {},
  fieldProps: Record<string, unknown> = {},
): Promise<{ wrapper: VueWrapper; state: { value: unknown }; tiptap: Editor }> {
  const made = field(
    KitMarkdownEditor,
    value,
    { label: 'Message', group: true, ...fieldProps },
    props,
  )
  await nextTick()
  const component = made.wrapper.findComponent(KitMarkdownEditor)
  const tiptap = (component.vm as unknown as { editor: () => Editor | undefined }).editor()
  if (!tiptap) {
    throw new Error('The editor did not start.')
  }
  return { ...made, tiptap }
}

/** An editor on its own, for a test that changes its props as a page would. */
async function alone(
  props: { modelValue: string } & Record<string, unknown>,
): Promise<{ wrapper: VueWrapper; tiptap: Editor }> {
  const wrapper = kept(
    mount(KitMarkdownEditor, {
      props: { label: 'Message', 'onUpdate:modelValue': () => undefined, ...props },
      attachTo: document.body,
    }),
  )
  await nextTick()
  const tiptap = (wrapper.vm as unknown as { editor: () => Editor | undefined }).editor()
  if (!tiptap) {
    throw new Error('The editor did not start.')
  }
  return { wrapper, tiptap }
}

function toolNames(root: Element): string[] {
  return [...root.querySelectorAll('[role="toolbar"] button')].map(
    (button) => button.getAttribute('aria-label') ?? '',
  )
}

function tool(root: Element, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('[role="toolbar"] button')].find(
    (button) => button.getAttribute('aria-label') === name,
  )
  if (!found) {
    throw new Error(`No "${name}" tool.`)
  }
  return found
}

async function press(target: HTMLElement): Promise<void> {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  target.click()
  await flushPromises()
  await nextTick()
}

function key(tiptap: Editor, name: string): void {
  tiptap.view.dom.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
}

/** Types `words` a character at a time, as the view takes text input, so its rules run. */
function type(tiptap: Editor, words: string): void {
  for (const ch of words) {
    const { from, to } = tiptap.state.selection
    const insert = () => tiptap.state.tr.insertText(ch, from, to)
    const handled = tiptap.view.someProp('handleTextInput', (f) =>
      f(tiptap.view, from, to, ch, insert),
    )
    if (!handled) {
      tiptap.view.dispatch(insert())
    }
  }
}

function text(root: Element): HTMLElement {
  const found = root.querySelector<HTMLElement>('[role="textbox"]')
  if (!found) {
    throw new Error('No text box.')
  }
  return found
}

describe('KitMarkdownEditor in the Discord dialect', () => {
  it('offers Discord’s tools, underline among them, named by its field, with nothing axe finds', async () => {
    const { wrapper } = await editor('**hi**', { dialect: 'discord' })
    expect(toolNames(wrapper.element)).toEqual([
      'Bold',
      'Italic',
      'Underline',
      'Strikethrough',
      'Code',
      'Spoiler',
      'Heading 1',
      'Heading 2',
      'Heading 3',
      'Subtext',
      'Quote',
      'Bulleted list',
      'Numbered list',
      'Code block',
      'Link',
      'Time',
      'Markdown',
    ])
    const box = text(wrapper.element)
    expect(box.getAttribute('aria-multiline')).toBe('true')
    expect(
      document.getElementById(box.getAttribute('aria-labelledby') ?? '')?.textContent,
    ).toContain('Message')
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('writes bold as stars and underline as underscores from its buttons', async () => {
    const { wrapper, state, tiptap } = await editor('words', { dialect: 'discord' })
    tiptap.commands.selectAll()
    await press(tool(wrapper.element, 'Bold'))
    expect(state.value).toBe('**words**')
    expect(tool(wrapper.element, 'Bold').getAttribute('aria-pressed')).toBe('true')
    await press(tool(wrapper.element, 'Bold'))
    await press(tool(wrapper.element, 'Underline'))
    expect(state.value).toBe('__words__')
    expect(tool(wrapper.element, 'Underline').getAttribute('aria-pressed')).toBe('true')
    expect(tool(wrapper.element, 'Bold').getAttribute('aria-pressed')).toBe('false')
  })

  it('reads `__` as underline and makes it so as it is typed', async () => {
    const { wrapper, state, tiptap } = await editor('__under__', { dialect: 'discord' })
    tiptap.commands.setTextSelection(3)
    await nextTick()
    expect(tool(wrapper.element, 'Underline').getAttribute('aria-pressed')).toBe('true')
    tiptap.commands.setContent('')
    // An input rule runs as text is typed, which a spec sends as the view's own text input.
    type(tiptap, ' __typed__')
    await nextTick()
    expect(state.value).toBe('__typed__')
  })

  it('suggests members and roles as `@` is typed, and puts in the one chosen', async () => {
    const members: KitDiscordSuggestion[] = [
      { kind: 'member', id: '1', name: 'Sam' },
      { kind: 'member', id: '2', name: 'Sasha' },
    ]
    const suggest = vi.fn((kind: string, query: string): KitDiscordSuggestion[] =>
      kind === 'member'
        ? members.filter((m) => m.name.toLowerCase().startsWith(query.toLowerCase()))
        : [{ kind: 'role', id: '9', name: 'Staff', color: 0x3366cc }],
    )
    const { wrapper, state, tiptap } = await editor('', { dialect: 'discord', suggest })
    tiptap.commands.insertContent('Hi @Sa')
    const list = await soon(() => {
      const found = wrapper.element.querySelector('[role="listbox"]')
      expect(found).not.toBeNull()
      return found as HTMLElement
    })
    expect(suggest).toHaveBeenCalledWith('member', 'Sa')
    expect([...list.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())).toEqual([
      '@Sam',
      '@Sasha',
      '@Staff',
    ])
    const box = text(wrapper.element)
    expect(box.getAttribute('aria-controls')).toBe(list.id)
    expect(box.getAttribute('aria-activedescendant')).toBe(
      list.querySelector('[role="option"]')?.id,
    )
    expect(await axeFindings(wrapper)).toEqual([])

    key(tiptap, 'ArrowDown')
    await nextTick()
    expect(box.getAttribute('aria-activedescendant')).toBe(
      list.querySelectorAll('[role="option"]')[1]?.id,
    )
    key(tiptap, 'Enter')
    await soon(() => {
      expect(wrapper.element.querySelector('[role="listbox"]')).toBeNull()
    })
    expect(state.value).toBe('Hi <@2>')
    expect(wrapper.element.querySelector('.kit-markdown-editor__token')?.textContent).toBe('@Sasha')
  })

  it('shows each token by the names the app gives, and again as they change', async () => {
    const { wrapper } = await alone({
      modelValue: '<@1> <#2> <@&3> <:wave:4> </ping:5>',
      dialect: 'discord',
    })
    const shown = (): string[] =>
      [...wrapper.element.querySelectorAll('.kit-markdown-editor__token')].map((t) => t.textContent)
    expect(shown()).toEqual([
      '@unknown member',
      '#unknown channel',
      '@unknown role',
      ':wave:',
      '/ping',
    ])
    await wrapper.setProps({
      names: {
        members: { 1: 'Sam' },
        channels: new Map([['2', 'general']]),
        roles: { 3: { name: 'Staff', color: 0xff0000 } },
        emoji: { 4: 'https://cdn.example/4.png' },
      },
    })
    expect(shown()).toEqual(['@Sam', '#general', '@Staff', '', '/ping'])
    expect(
      wrapper.element.querySelector('.kit-markdown-editor__token circle')?.getAttribute('fill'),
    ).toBe('#ff0000')
    expect(
      wrapper.element.querySelector('.kit-markdown-editor__token img')?.getAttribute('alt'),
    ).toBe(':wave:')
  })

  it('links the words chosen to an address, and refuses one Discord can’t link', async () => {
    const { wrapper, state, tiptap } = await editor('see this', { dialect: 'discord' })
    tiptap.commands.setTextSelection({ from: 5, to: 9 })
    await press(tool(wrapper.element, 'Link'))
    const address = await soon(() => {
      const found = document.querySelector<HTMLInputElement>('.kit-popover input')
      expect(found).not.toBeNull()
      return found!
    })
    address.value = 'mailto:a@x.y'
    address.dispatchEvent(new Event('input'))
    address.form?.requestSubmit()
    await nextTick()
    expect(document.querySelector('.kit-popover')?.textContent).toContain('Use a web address')
    address.value = 'x.y/page'
    address.dispatchEvent(new Event('input'))
    address.form?.requestSubmit()
    await flushPromises()
    expect(state.value).toBe('see [this](https://x.y/page)')
  })

  it.each(['discord', 'commonmark'])(
    'links to a word the app puts an address in the place of, in the %s dialect',
    async (dialect) => {
      const { wrapper, state, tiptap } = await editor('see this', { dialect, addresses: ['$URL'] })
      const link = async (href: string): Promise<void> => {
        await press(tool(wrapper.element, 'Link'))
        const address = await soon(() => {
          const found = document.querySelector<HTMLInputElement>('.kit-popover input')
          expect(found).not.toBeNull()
          return found!
        })
        address.value = href
        address.dispatchEvent(new Event('input'))
        address.form?.requestSubmit()
        await flushPromises()
        // The popover hands focus back in a task of its own, and a press before that is lost to it.
        await new Promise((done) => setTimeout(done))
      }
      tiptap.commands.setTextSelection({ from: 5, to: 9 })
      await link(' $URL ')
      expect(state.value).toBe('see [this]($URL)')
      // One no word is named for is taken as the start of a web address, as any other is.
      await link('$OTHER')
      expect(state.value).toBe('see [this](https://$OTHER)')
    },
  )

  it('reads its text again as the words that stand for an address change', async () => {
    const { wrapper } = await alone({ modelValue: '[Watch]($URL) $URL', dialect: 'discord' })
    const links = (): string[] =>
      [...wrapper.element.querySelectorAll('.kit-markdown-editor__text a')].map(
        (a) => a.textContent,
      )
    expect(links()).toEqual([])
    await wrapper.setProps({ addresses: ['$URL'] })
    expect(links()).toEqual(['Watch', '$URL'])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('puts in a time, shown as the person chooses', async () => {
    const { wrapper, state } = await editor('', { dialect: 'discord' })
    await press(tool(wrapper.element, 'Time'))
    const form = await soon(() => {
      const found = document.querySelector<HTMLFormElement>('.kit-popover form')
      expect(found).not.toBeNull()
      return found!
    })
    expect(form.textContent).toContain('Shown as')
    form.requestSubmit()
    await flushPromises()
    expect(state.value).toMatch(/^<t:\d+:f>$/)
  })
})

describe('KitMarkdownEditor in the CommonMark dialect', () => {
  it('offers CommonMark’s tools, a divider and no underline', async () => {
    const { wrapper } = await editor('')
    expect(toolNames(wrapper.element)).toEqual([
      'Bold',
      'Italic',
      'Strikethrough',
      'Code',
      'Heading 2',
      'Heading 3',
      'Quote',
      'Bulleted list',
      'Numbered list',
      'Code block',
      'Divider',
      'Link',
      'Markdown',
    ])
  })

  it('keeps the model as it is until the text changes, and takes a value set from outside', async () => {
    const { wrapper, tiptap } = await alone({ modelValue: '__bold__' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    tiptap.commands.insertContentAt(tiptap.state.doc.content.size, {
      type: 'paragraph',
      content: [{ type: 'text', text: 'more' }],
    })
    await nextTick()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['**bold**\n\nmore'])
    await wrapper.setProps({ modelValue: '# New' })
    expect(tiptap.getHTML()).toContain('New</h1>')
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1)
    await wrapper.setProps({ modelValue: '**bold**\n\nmore' })
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1)
  })

  it('counts its Markdown against the limit, and marks it as over past it', async () => {
    const { wrapper, tiptap } = await editor('**12**', { limit: 7 }, { error: '' })
    const count = wrapper.get('.kit-markdown-editor__count')
    expect(count.text()).toBe('6 / 7')
    expect(text(wrapper.element).getAttribute('aria-describedby')).toContain(count.attributes('id'))
    tiptap.commands.insertContentAt(tiptap.state.doc.content.size - 1, {
      type: 'text',
      text: 'xyz',
    })
    await nextTick()
    await nextTick()
    expect(count.text()).toBe('9 / 7 (2 over)')
    expect(text(wrapper.element).getAttribute('aria-invalid')).toBe('true')
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('2 characters over the limit')
  })

  it('brings an app’s own tool, and its piece', async () => {
    const run = vi.fn()
    const piece = Extension.create({ name: 'shout' })
    const { wrapper } = await editor('', {
      extensions: [{ extension: piece, tool: { name: 'shout', label: 'Shout', glyph: '!', run } }],
    })
    expect(toolNames(wrapper.element).slice(-2)).toEqual(['Shout', 'Markdown'])
    await press(tool(wrapper.element, 'Shout'))
    expect(run).toHaveBeenCalledOnce()
  })

  it('shows an extension’s tools as their own group, each only where it applies', async () => {
    const inHeading = (e: Editor): boolean => e.isActive('heading')
    const { wrapper, tiptap } = await editor('## Opening hours\n\nTen until six.', {
      extensions: [
        {
          extension: Extension.create({ name: 'outline' }),
          tools: [
            { name: 'anchor', label: 'Link to this heading', glyph: '#', applies: inHeading },
            {
              name: 'outline',
              label: 'Insert an outline',
              glyph: '≡',
              run: vi.fn(),
              applies: (e: Editor) => !inHeading(e),
            },
          ],
        },
        {
          extension: Extension.create({ name: 'quiet' }),
          tool: { name: 'hush', label: 'Hush', glyph: 'h' },
        },
      ],
    })
    const separators = (): number => wrapper.findAll('.kit-markdown-editor__separator').length
    tiptap.commands.setTextSelection(3)
    await nextTick()
    expect(toolNames(wrapper.element).slice(-3)).toEqual([
      'Link to this heading',
      'Hush',
      'Markdown',
    ])
    const withHeading = separators()

    tiptap.commands.setTextSelection(tiptap.state.doc.content.size - 1)
    await nextTick()
    expect(toolNames(wrapper.element)).not.toContain('Link to this heading')
    expect(toolNames(wrapper.element).slice(-3)).toEqual(['Insert an outline', 'Hush', 'Markdown'])
    expect(separators()).toBe(withHeading)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('opens a menu tool’s items, runs the one chosen, and gives the text its focus back', async () => {
    const chosen: string[] = []
    const { wrapper } = await editor('A note', {
      extensions: [
        {
          extension: Extension.create({ name: 'widget' }),
          tool: {
            name: 'widget',
            label: 'Insert a widget',
            glyph: '+',
            menu: () =>
              ['Opening hours', 'The menu'].map((label) => ({
                label,
                run: () => {
                  chosen.push(label)
                },
              })),
          },
        },
      ],
    })
    const button = tool(wrapper.element, 'Insert a widget')
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    await press(button)
    const menu = await soon(() => {
      const found = document.querySelector<HTMLElement>('[role="menu"]')
      if (!found) {
        throw new Error('No menu is open.')
      }
      return found
    })
    expect(menu.getAttribute('aria-label')).toBe('Insert a widget')
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(items.map((item) => item.textContent.trim())).toEqual(['Opening hours', 'The menu'])
    expect(await axeFindings(wrapper)).toEqual([])

    items[1]?.click()
    await flushPromises()
    await nextTick()
    expect(chosen).toEqual(['The menu'])
    await soon(() => {
      if (document.querySelector('[role="menu"]')) {
        throw new Error('The menu is still open.')
      }
    })
    // The menu leaves focus off its button, for the text, which jsdom can't focus (the browser
    // run, e2e/editor.spec.ts, sees it land there).
    expect(document.activeElement).not.toBe(button)
  })
})

describe('KitMarkdownEditor’s profiles', () => {
  it('takes marks only on one line, for a title', async () => {
    const { wrapper, state, tiptap } = await editor('A **title**', {
      dialect: 'discord',
      profile: 'inline',
    })
    expect(toolNames(wrapper.element)).toEqual([
      'Bold',
      'Italic',
      'Underline',
      'Strikethrough',
      'Code',
      'Spoiler',
    ])
    expect(text(wrapper.element).getAttribute('aria-multiline')).toBe('false')
    tiptap.commands.focus('end')
    key(tiptap, 'Enter')
    await nextTick()
    expect(tiptap.state.doc.childCount).toBe(1)
    expect(state.value).toBe('A **title**')
  })

  it('takes plain text, with no toolbar, for a footer', async () => {
    const { wrapper } = await editor(
      '**as typed**',
      { dialect: 'discord', profile: 'plain', label: 'Footer' },
      {},
    )
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(false)
    expect(text(wrapper.element).textContent).toBe('**as typed**')
  })

  it('is named by its label where no caption names it, and can be turned off', async () => {
    const { wrapper, tiptap } = await alone({ modelValue: '', label: 'Notes', disabled: true })
    const box = text(wrapper.element)
    expect(box.getAttribute('aria-label')).toBe('Notes')
    expect(box.getAttribute('aria-disabled')).toBe('true')
    expect(tiptap.isEditable).toBe(false)
    expect(tool(wrapper.element, 'Bold').disabled).toBe(true)
    await wrapper.setProps({ disabled: false })
    expect(tiptap.isEditable).toBe(true)
  })
})

/** Opens the list `typed` brings up, and returns its options' words. */
async function suggested(wrapper: VueWrapper, tiptap: Editor, typed: string): Promise<string[]> {
  // The list of the last choice closes first.
  await soon(() => {
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
  })
  tiptap.commands.insertContent(typed)
  return soon(() => {
    const options = [...wrapper.element.querySelectorAll('[role="option"]')]
    expect(options.length).toBeGreaterThan(0)
    return options.map((o) => o.textContent.trim())
  })
}

const SERVER: KitDiscordSuggestion[] = [
  { kind: 'channel', id: '3', name: 'general' },
  { kind: 'emoji', id: '4', name: 'wave', image: 'https://cdn.example/4.png' },
  { kind: 'emoji', id: '', name: 'smile', text: '😄' },
  { kind: 'command', id: '5', name: 'ping' },
  { kind: 'role', id: '6', name: 'Mods' },
]

describe('KitMarkdownEditor’s Discord suggestions', () => {
  const suggest = (kind: string, query: string): KitDiscordSuggestion[] =>
    SERVER.filter((item) => item.kind === kind && item.name.startsWith(query))

  it('suggests a channel, a command and an emoji, and puts each in as Discord writes it', async () => {
    const { wrapper, state, tiptap } = await editor('', { dialect: 'discord', suggest })
    expect(await suggested(wrapper, tiptap, '#ge')).toEqual(['#general'])
    key(tiptap, 'Tab')
    expect(await suggested(wrapper, tiptap, '/pi')).toEqual(['/ping'])
    key(tiptap, 'Enter')
    expect(await suggested(wrapper, tiptap, ':wa')).toEqual([':wave:'])
    expect(wrapper.find('[role="option"] img').attributes('src')).toBe('https://cdn.example/4.png')
    await wrapper.get('[role="option"]').trigger('click')
    expect(await suggested(wrapper, tiptap, ':sm')).toEqual(['😄 :smile:'])
    await wrapper.get('[role="option"]').trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(state.value).toBe('<#3> </ping:5> <:wave:4> 😄')
    const tokens = [...wrapper.element.querySelectorAll('.kit-markdown-editor__token')]
    expect(tokens.map((t) => t.textContent)).toEqual(['#general', '/ping', ''])
  })

  it('waits for two letters of an emoji’s name, and asks nothing with no `suggest`', async () => {
    const { wrapper, tiptap } = await editor('', { dialect: 'discord', suggest })
    tiptap.commands.insertContent(':w')
    await flushPromises()
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    const bare = await editor('', { dialect: 'discord' })
    bare.tiptap.commands.insertContent('@Sa')
    await flushPromises()
    expect(bare.wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(text(bare.wrapper.element).getAttribute('aria-autocomplete')).toBeNull()
  })

  it('moves up from the first suggestion round to the last, and closes on Escape', async () => {
    const { wrapper, tiptap } = await editor('', { dialect: 'discord', suggest })
    expect(await suggested(wrapper, tiptap, '@M')).toEqual(['@Mods'])
    key(tiptap, 'ArrowUp')
    await nextTick()
    expect(wrapper.get('[role="option"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('.kit-markdown-editor__announcement').text()).toBe(
      '1 suggestion; up and down to choose',
    )
    key(tiptap, 'Escape')
    await soon(() => {
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    })
  })
})

describe('KitMarkdownEditor’s tools', () => {
  /** A tool, pressed on the whole text, and what it writes. */
  async function written(dialect: string, start: string, name: string): Promise<unknown> {
    const { wrapper, state, tiptap } = await editor(start, { dialect })
    tiptap.commands.selectAll()
    await press(tool(wrapper.element, name))
    const value = state.value
    unmountKept()
    return value
  }

  it('writes each Discord tool’s Markdown', async () => {
    const expected: Record<string, string> = {
      Italic: '*words*',
      Strikethrough: '~~words~~',
      Code: '`words`',
      Spoiler: '||words||',
      'Heading 1': '# words',
      'Heading 2': '## words',
      'Heading 3': '### words',
      Subtext: '-# words',
      Quote: '> words',
      'Bulleted list': '- words',
      'Numbered list': '1. words',
      'Code block': '```\nwords\n```',
    }
    for (const [name, markdown] of Object.entries(expected)) {
      expect({ name, written: await written('discord', 'words', name) }).toEqual({
        name,
        written: markdown,
      })
    }
  })

  it('writes a divider in CommonMark', async () => {
    const { wrapper, state, tiptap } = await editor('words')
    tiptap.commands.focus('end')
    await press(tool(wrapper.element, 'Divider'))
    expect(state.value).toBe('words\n\n---')
  })

  it('takes the link off words that have one', async () => {
    const { wrapper, state, tiptap } = await editor('[here](https://x.y)')
    tiptap.commands.setTextSelection(2)
    await press(tool(wrapper.element, 'Link'))
    const remove = await soon(() => {
      const found = [...document.querySelectorAll<HTMLButtonElement>('.kit-popover button')].find(
        (b) => b.textContent.trim() === 'Remove the link',
      )
      expect(found).toBeDefined()
      return found!
    })
    expect(document.querySelector<HTMLInputElement>('.kit-popover input')?.value).toBe(
      'https://x.y',
    )
    remove.click()
    await flushPromises()
    expect(state.value).toBe('here')
  })

  it('links an address typed with nothing chosen', async () => {
    const { wrapper, state, tiptap } = await editor('here')
    tiptap.commands.setTextSelection(tiptap.state.doc.content.size - 1)
    await press(tool(wrapper.element, 'Link'))
    const address = await soon(() => {
      const found = document.querySelector<HTMLInputElement>('.kit-popover input')
      expect(found).not.toBeNull()
      return found!
    })
    address.value = 'mailto:a@x.y'
    address.dispatchEvent(new Event('input'))
    address.form?.requestSubmit()
    await flushPromises()
    expect(state.value).toBe('here<mailto:a@x.y>')
  })

  it('takes an empty address as taking the link off', async () => {
    const { wrapper, state, tiptap } = await editor('[here](https://x.y)', { dialect: 'discord' })
    tiptap.commands.setTextSelection(2)
    await press(tool(wrapper.element, 'Link'))
    const address = await soon(() => {
      const found = document.querySelector<HTMLInputElement>('.kit-popover input')
      expect(found).not.toBeNull()
      return found!
    })
    address.value = ' '
    address.dispatchEvent(new Event('input'))
    address.form?.requestSubmit()
    await flushPromises()
    expect(state.value).toBe('here')
  })

  it('draws the app’s icons in the Time popover’s date picker and select', async () => {
    const icon = (name: string) => () => h('svg', { 'data-icon': name })
    const { wrapper } = field(
      KitMarkdownEditor,
      '',
      { label: 'Message', group: true },
      { dialect: 'discord' },
      {
        'open-icon': icon('calendar'),
        'previous-icon': icon('previous'),
        'next-icon': icon('next'),
        chevron: icon('chevron'),
        check: icon('check'),
      },
    )
    await nextTick()
    await press(tool(wrapper.element, 'Time'))
    const form = await soon(() => {
      const found = document.querySelector<HTMLFormElement>('.kit-popover form')
      expect(found).not.toBeNull()
      return found!
    })
    expect(form.querySelector('.kit-date-field__open [data-icon="calendar"]')).not.toBeNull()
    expect(form.querySelector('[data-icon="chevron"]')).not.toBeNull()
    // None of the kit's own marks shows beside the app's.
    expect(form.querySelectorAll('.kit-date-field__open svg')).toHaveLength(1)
  })

  it('writes the app’s words in place of its own, its tools’ names among them', async () => {
    const { wrapper } = await editor('Hi', {
      dialect: 'discord',
      limit: 10,
      words: {
        bold: 'Gras',
        heading: (level: number) => `Titre ${String(level)}`,
        time: 'Heure',
        timeStyle: 'Affichée comme',
        timeStyles: { f: 'Date', F: 'Jour', d: 'd', D: 'D', t: 't', T: 'T', R: 'Relative' },
        count: (used: string, most: string) => `${used} sur ${most}`,
      },
    })
    expect(toolNames(wrapper.element)).toEqual(
      expect.arrayContaining(['Gras', 'Italic', 'Titre 1', 'Heure']),
    )
    expect(wrapper.get('.kit-markdown-editor__count').text()).toBe('2 sur 10')
    await press(tool(wrapper.element, 'Heure'))
    const form = await soon(() => {
      const found = document.querySelector<HTMLFormElement>('.kit-popover form')
      expect(found).not.toBeNull()
      return found!
    })
    expect(form.textContent).toContain('Affichée comme')
    // The rest are the editor's own.
    expect(form.textContent).toContain('Insert the time')
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('refuses a time with no date and time', async () => {
    const { wrapper } = await editor('', { dialect: 'discord' })
    await press(tool(wrapper.element, 'Time'))
    const form = await soon(() => {
      const found = [...document.querySelectorAll<HTMLFormElement>('.kit-popover form')].find(
        (candidate) => candidate.textContent.includes('Shown as'),
      )
      expect(found).toBeDefined()
      return found!
    })
    wrapper.findComponent({ name: 'KitDatePicker' }).vm.$emit('update:modelValue', '')
    await nextTick()
    form.requestSubmit()
    await nextTick()
    expect(form.textContent).toContain('Choose a date and a time.')
  })
})

describe('KitMarkdownEditor’s keys and focus', () => {
  function shiftEnter(tiptap: Editor): void {
    tiptap.view.dom.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  it('starts a new line on Shift+Enter in Discord, and a line of code inside a code block', async () => {
    const { state, tiptap } = await editor('a', { dialect: 'discord' })
    tiptap.commands.focus('end')
    shiftEnter(tiptap)
    type(tiptap, 'b')
    await nextTick()
    expect(state.value).toBe('a\nb')
    tiptap.commands.setContent('')
    tiptap.commands.toggleCodeBlock()
    type(tiptap, 'x')
    shiftEnter(tiptap)
    type(tiptap, 'y')
    await nextTick()
    expect(state.value).toBe('```\nx\ny\n```')
  })

  it('takes focus when asked, and says when it loses it', async () => {
    const { wrapper, tiptap } = await alone({ modelValue: 'a' })
    ;(wrapper.vm as unknown as { focus: () => void }).focus()
    tiptap.view.dom.dispatchEvent(new FocusEvent('focus'))
    await nextTick()
    expect(wrapper.classes()).toContain('is-focused')
    tiptap.view.dom.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-focused')
    expect(wrapper.emitted('blur')).toHaveLength(1)
  })
})

describe('KitMarkdownEditor’s smaller paths', () => {
  const suggest = (kind: string, query: string): KitDiscordSuggestion[] =>
    [...SERVER, { kind: 'emoji' as const, id: '', name: 'nothing' }].filter(
      (item) => item.kind === kind && item.name.startsWith(query),
    )

  it('puts in a role chosen, by its name, and nothing for an emoji with neither id nor text', async () => {
    const { wrapper, state, tiptap } = await editor('', { dialect: 'discord', suggest })
    expect(await suggested(wrapper, tiptap, '@M')).toEqual(['@Mods'])
    await wrapper.get('[role="option"]').trigger('mousedown')
    key(tiptap, 'Enter')
    expect(await suggested(wrapper, tiptap, ':no')).toEqual([':nothing:'])
    key(tiptap, 'Enter')
    await nextTick()
    expect(state.value).toBe('<@&6> :no')
    expect(wrapper.get('.kit-markdown-editor__token').text()).toBe('@Mods')
  })

  it('leaves a key alone while what is typed matches nothing', async () => {
    const { wrapper, state, tiptap } = await editor('', { dialect: 'discord', suggest })
    tiptap.commands.insertContent('@zz')
    await flushPromises()
    key(tiptap, 'ArrowDown')
    await nextTick()
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(state.value).toBe('@zz')
  })

  it('links an address as it is typed whole, from its scheme', async () => {
    const { state, tiptap } = await editor('', { dialect: 'discord' })
    type(tiptap, 'see https://x.y now x.y ')
    await nextTick()
    expect(state.value).toBe('see https://x.y now x.y')
  })

  it('draws a token as words for a copy, and reads one pasted back', async () => {
    const { tiptap } = await editor('<@1> and <bad>', { dialect: 'discord' })
    tiptap.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'discordToken', attrs: { raw: '<@1>' } },
            { type: 'text', text: ' ' },
            { type: 'discordToken', attrs: { raw: '<nonsense>' } },
          ],
        },
      ],
    })
    expect(tiptap.getHTML()).toContain('>@unknown member</span>')
    expect(tiptap.getHTML()).toContain('>&lt;nonsense&gt;</span>')
    expect(tiptap.getText()).toBe('<@1> <nonsense>')
    tiptap.commands.selectAll()
    tiptap.commands.toggleBold()
    expect(tiptap.getJSON().content[0]?.content?.[0]?.marks).toEqual([{ type: 'bold' }])
    tiptap.commands.setContent('')
    tiptap.view.pasteHTML('<p>to <span data-discord-token="&lt;#2&gt;">#x</span></p>')
    expect(tiptap.getJSON().content[0]?.content?.[1]).toEqual({
      type: 'discordToken',
      attrs: { raw: '<#2>' },
    })
  })

  it('takes an app’s piece with no tool, and is named for its words where nothing names it', async () => {
    const { wrapper } = await alone({
      modelValue: '',
      label: undefined,
      extensions: [{ extension: Extension.create({ name: 'quiet' }) }],
    })
    expect(toolNames(wrapper.element).slice(-2)).toEqual(['Link', 'Markdown'])
    expect(text(wrapper.element).getAttribute('aria-label')).toBe('Formatted text')
  })

  it('refuses an address CommonMark can’t link', async () => {
    const { wrapper } = await editor('see this')
    await press(tool(wrapper.element, 'Link'))
    const address = await soon(() => {
      const found = document.querySelector<HTMLInputElement>('.kit-popover input')
      expect(found).not.toBeNull()
      return found!
    })
    address.value = 'ftp://x.y'
    address.dispatchEvent(new Event('input'))
    address.form?.requestSubmit()
    await nextTick()
    expect(document.querySelector('.kit-popover')?.textContent).toContain('or an email address')
  })

  it('puts in the moment chosen, from the top of the hour now, in the style chosen', async () => {
    const { wrapper, state } = await editor('', { dialect: 'discord' })
    await press(tool(wrapper.element, 'Time'))
    const form = await soon(() => {
      const found = document.querySelector<HTMLFormElement>('.kit-popover form')
      expect(found?.textContent).toContain('Shown as')
      return found!
    })
    const picker = wrapper.findComponent({ name: 'KitDatePicker' })
    expect(picker.props('time')).toBe(true)
    expect(new Date(String(picker.props('modelValue'))).getMinutes()).toBe(0)
    picker.vm.$emit('update:modelValue', '2026-12-03T19:30:00Z')
    wrapper.findComponent({ name: 'KitSelect' }).vm.$emit('update:modelValue', 'R')
    await nextTick()
    form.requestSubmit()
    await flushPromises()
    expect(state.value).toBe(`<t:${String(Date.parse('2026-12-03T19:30:00Z') / 1000)}:R>`)
  })
})

describe('KitMarkdownEditor’s Markdown view', () => {
  function markdown(root: Element): HTMLTextAreaElement | null {
    return root.querySelector('textarea')
  }

  /** Types `words` into the Markdown as a person does, in place of what it held. */
  async function typeMarkdown(root: Element, words: string): Promise<void> {
    const box = markdown(root)
    if (!box) {
      throw new Error('No Markdown shows.')
    }
    box.value = words
    box.dispatchEvent(new Event('input'))
    await nextTick()
  }

  it('shows the value as its Markdown in place, the field’s control while it shows', async () => {
    const value = '## The shelf\n\n* atlases\n* maps'
    const { wrapper, state } = await editor(
      value,
      { limit: 100 },
      { hint: 'What a visitor reads.' },
    )
    const root: Element = wrapper.element
    const toggle = tool(root, 'Markdown')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(toggle.querySelector('svg')).not.toBeNull()
    expect(toggle.textContent.trim()).toBe('')
    const formatted = text(root)
    const named = {
      id: formatted.id,
      labelledBy: formatted.getAttribute('aria-labelledby'),
      describedBy: formatted.getAttribute('aria-describedby'),
    }

    await press(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    const box = markdown(root)!
    // As it is stored, not as the editor would write it (`- atlases`).
    expect(box.value).toBe(value)
    expect(box.id).toBe(named.id)
    expect(box.getAttribute('aria-labelledby')).toBe(named.labelledBy)
    expect(box.getAttribute('aria-describedby')).toBe(named.describedBy)
    // The formatted text, hidden, gives up its id and its name.
    expect(document.querySelectorAll(`[id="${named.id}"]`)).toHaveLength(1)
    expect(formatted.hasAttribute('aria-labelledby')).toBe(false)
    expect(root.querySelector<HTMLElement>('.kit-markdown-editor__surface')?.hidden).toBe(true)
    const others = toolNames(root).filter((name) => name !== 'Markdown')
    expect(others.every((name) => tool(root, name).disabled)).toBe(true)
    expect(toggle.disabled).toBe(false)
    expect(await axeFindings(wrapper)).toEqual([])

    await press(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(markdown(root)).toBeNull()
    expect(text(root).id).toBe(named.id)
    expect(tool(root, 'Bold').disabled).toBe(false)
    expect(state.value).toBe(value)
    expect(wrapper.findComponent(KitMarkdownEditor).emitted('update:modelValue')).toBeUndefined()
  })

  it('leaves the value as it was in either dialect when nothing is typed', async () => {
    for (const [dialect, value] of [
      ['commonmark', '* one\n* two\n\nSome __strong__ words'],
      ['discord', '* one\n* two\nSome *slanted* words'],
    ] as const) {
      const { wrapper, tiptap } = await alone({ modelValue: value, dialect })
      const before = tiptap.getJSON()
      await press(tool(wrapper.element, 'Markdown'))
      expect(markdown(wrapper.element)?.value).toBe(value)
      await press(tool(wrapper.element, 'Markdown'))
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(tiptap.getJSON()).toEqual(before)
    }
  })

  it('takes what is typed as the value, and reads it through the dialect on the way back', async () => {
    const typed = '__under__ and **bold**'
    for (const [dialect, mark] of [
      ['commonmark', 'bold'],
      ['discord', 'underline'],
    ] as const) {
      const { wrapper, state, tiptap } = await editor('', { dialect })
      const toggle = tool(wrapper.element, 'Markdown')
      await press(toggle)
      await typeMarkdown(wrapper.element, typed)
      expect(state.value).toBe(typed)
      await press(toggle)
      expect(state.value).toBe(typed)
      expect(tiptap.getJSON().content[0]?.content?.[0]).toEqual({
        type: 'text',
        text: 'under',
        marks: [{ type: mark }],
      })
    }
  })

  it('writes back what was typed, once the formatted text is edited', async () => {
    // Each ends on plain words in a paragraph, which the edit adds to.
    for (const [dialect, typed] of [
      [
        'commonmark',
        '# Title\n\n- [ ] a task\n- [x] done\n\n> A **quote**\n\nWith [a link](https://example.com) here',
      ],
      ['discord', '# Title\n> quoted\n-# small print\n||secret|| and __under__ here'],
    ] as const) {
      const { wrapper, state, tiptap } = await editor('', { dialect })
      const toggle = tool(wrapper.element, 'Markdown')
      await press(toggle)
      await typeMarkdown(wrapper.element, typed)
      await press(toggle)
      tiptap.chain().focus('end').insertContent(' more').run()
      await nextTick()
      expect(state.value).toBe(`${typed} more`)
    }
  })

  it('counts the Markdown as it is typed, and marks it as over past the limit', async () => {
    const { wrapper } = await editor('', { limit: 5 }, { error: '' })
    await press(tool(wrapper.element, 'Markdown'))
    await typeMarkdown(wrapper.element, '**bold**')
    expect(wrapper.get('.kit-markdown-editor__count').text()).toBe('8 / 5 (3 over)')
    expect(markdown(wrapper.element)?.getAttribute('aria-invalid')).toBe('true')
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('3 characters over the limit')
  })

  it('reads a value set from outside while the Markdown shows, once the text shows again', async () => {
    const { wrapper, tiptap } = await alone({ modelValue: 'one' })
    await press(tool(wrapper.element, 'Markdown'))
    await wrapper.setProps({ modelValue: '**two**' })
    expect(markdown(wrapper.element)?.value).toBe('**two**')
    expect(tiptap.getText()).toBe('one')
    await press(tool(wrapper.element, 'Markdown'))
    expect(tiptap.getJSON().content[0]?.content?.[0]).toEqual({
      type: 'text',
      text: 'two',
      marks: [{ type: 'bold' }],
    })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('reads nothing again when what is typed is what the text already writes', async () => {
    const { wrapper, state, tiptap } = await editor('__bold__')
    const toggle = tool(wrapper.element, 'Markdown')
    const doc = tiptap.state.doc
    await press(toggle)
    await typeMarkdown(wrapper.element, '**bold**')
    expect(state.value).toBe('**bold**')
    await press(toggle)
    expect(tiptap.state.doc).toBe(doc)
  })

  it('starts on its Markdown when asked, and tells the page when it switches', async () => {
    const { wrapper } = await alone({ modelValue: 'a', view: 'markdown' })
    expect(markdown(wrapper.element)?.value).toBe('a')
    expect(tool(wrapper.element, 'Markdown').getAttribute('aria-pressed')).toBe('true')
    await wrapper.setProps({
      'onUpdate:view': (view: string) => wrapper.setProps({ view }),
    })
    await press(tool(wrapper.element, 'Markdown'))
    expect(wrapper.emitted('update:view')).toEqual([['formatted']])
    expect(markdown(wrapper.element)).toBeNull()
    await wrapper.setProps({ view: 'markdown' })
    expect(markdown(wrapper.element)).not.toBeNull()
  })

  it('offers no toggle when the app turns it off, or outside the full profile', async () => {
    const off = await alone({ modelValue: 'a', viewToggle: false })
    expect(toolNames(off.wrapper.element)).not.toContain('Markdown')
    // The app's own control may still show it.
    await off.wrapper.setProps({ view: 'markdown' })
    expect(markdown(off.wrapper.element)?.value).toBe('a')

    const inline = await alone({ modelValue: 'a', profile: 'inline', view: 'markdown' })
    expect(toolNames(inline.wrapper.element)).not.toContain('Markdown')
    expect(markdown(inline.wrapper.element)).toBeNull()
    expect(text(inline.wrapper.element).textContent).toBe('a')
  })

  it('moves the focus to the text that shows on a press from the text, and keeps it on a key', async () => {
    const { wrapper, tiptap } = await alone({ modelValue: 'some words' })
    const toggle = tool(wrapper.element, 'Markdown')
    tiptap.commands.focus('end')
    tiptap.view.dom.focus()
    await press(toggle)
    const box = markdown(wrapper.element)!
    expect(document.activeElement).toBe(box)
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, 0])
    expect(wrapper.classes()).toContain('is-focused')
    expect(wrapper.emitted('blur')).toBeUndefined()

    // Back, with nothing typed: the text keeps its place.
    const focused = vi.spyOn(tiptap.view, 'focus')
    await press(toggle)
    await soon(() => {
      expect(focused).toHaveBeenCalled()
    })
    expect(tiptap.state.selection.from).toBe(tiptap.state.doc.content.size - 1)

    // By a key, the focus stays on the toggle, as a toggle's does.
    toggle.focus()
    toggle.click()
    await flushPromises()
    expect(markdown(wrapper.element)).not.toBeNull()
    expect(document.activeElement).toBe(toggle)
    toggle.click()
    await flushPromises()
    expect(document.activeElement).toBe(toggle)
  })

  it('starts the text at its start when what was typed is read', async () => {
    const { wrapper, tiptap } = await editor('some words')
    const toggle = tool(wrapper.element, 'Markdown')
    await press(toggle)
    const box = markdown(wrapper.element)!
    box.focus()
    await typeMarkdown(wrapper.element, 'other words, and more')
    await press(toggle)
    await soon(() => {
      expect(document.activeElement).toBe(tiptap.view.dom)
    })
    expect(tiptap.state.selection.from).toBe(1)
    // The focus moved within the field, which the page never hears as leaving it.
    expect(wrapper.findComponent(KitMarkdownEditor).emitted('blur')).toBeUndefined()
    expect(wrapper.findComponent(KitMarkdownEditor).classes()).toContain('is-focused')
  })

  it('is named by its label, or for its words where nothing names it, and the app’s words', async () => {
    const named = await alone({ modelValue: '', label: 'Notes', view: 'markdown' })
    expect(markdown(named.wrapper.element)?.getAttribute('aria-label')).toBe('Notes')
    const unnamed = await alone({
      modelValue: '',
      label: undefined,
      view: 'markdown',
      words: { markdown: 'Source', markdownText: 'Source text' },
    })
    expect(markdown(unnamed.wrapper.element)?.getAttribute('aria-label')).toBe('Source text')
    expect(tool(unnamed.wrapper.element, 'Source').getAttribute('aria-pressed')).toBe('true')
  })

  it('takes the app’s icon, and is turned off with the editor', async () => {
    const wrapper = kept(
      mount(KitMarkdownEditor, {
        props: { modelValue: 'a', label: 'Notes', view: 'markdown', disabled: true },
        slots: { 'tool-markdown': () => h('i', { class: 'app-icon' }) },
        attachTo: document.body,
      }),
    )
    await nextTick()
    const toggle = tool(wrapper.element, 'Markdown')
    expect(toggle.querySelector('.app-icon')).not.toBeNull()
    expect(toggle.querySelector('svg')).toBeNull()
    expect(toggle.disabled).toBe(true)
    expect(markdown(wrapper.element)?.disabled).toBe(true)
  })

  it('takes focus when asked, and says when it loses it', async () => {
    const { wrapper } = await alone({ modelValue: 'a', view: 'markdown' })
    ;(wrapper.vm as unknown as { focus: () => void }).focus()
    const box = markdown(wrapper.element)!
    expect(document.activeElement).toBe(box)
    await nextTick()
    expect(wrapper.classes()).toContain('is-focused')
    box.blur()
    await nextTick()
    expect(wrapper.classes()).not.toContain('is-focused')
    expect(wrapper.emitted('blur')).toHaveLength(1)
  })
})

// jsdom lays nothing out, so these give the toolbar a width and each tool and separator its own,
// stand in for the observer that hears the toolbar's width change, and run its frames when asked.
describe('KitMarkdownEditor’s toolbar rows', () => {
  let toolbarWidth = 0
  const frames = new Map<number, FrameRequestCallback>()
  let lastFrame = 0

  class WidthWatcher {
    static made: WidthWatcher[] = []
    watched: Element[] = []
    disconnected = false
    constructor(readonly hear: ResizeObserverCallback) {
      WidthWatcher.made.push(this)
    }
    observe(target: Element): void {
      this.watched.push(target)
    }
    unobserve(target: Element): void {
      this.watched = this.watched.filter((watched) => watched !== target)
    }
    disconnect(): void {
      this.disconnected = true
    }
  }

  beforeEach(() => {
    toolbarWidth = 500
    frames.clear()
    WidthWatcher.made = []
    vi.stubGlobal('ResizeObserver', WidthWatcher)
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      lastFrame += 1
      frames.set(lastFrame, run)
      return lastFrame
    })
    vi.stubGlobal('cancelAnimationFrame', (frame: number) => frames.delete(frame))
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const width = this.classList.contains('kit-markdown-editor__tools')
        ? toolbarWidth
        : this.classList.contains('kit-markdown-editor__separator')
          ? 9
          : this.classList.contains('kit-markdown-editor__tool')
            ? 44
            : 0
      return new DOMRect(0, 0, width, 40)
    })
  })

  afterEach(() => {
    unmountKept()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  /** The toolbar's rows as drawn: each tool by its name, a separator as `|`. */
  function rows(root: Element): string[][] {
    const box = root.querySelector('.kit-markdown-editor__tools')
    const drawn: string[][] = [[]]
    for (const child of box?.children ?? []) {
      if (child.classList.contains('kit-markdown-editor__break')) {
        drawn.push([])
      } else {
        drawn.at(-1)?.push(child.getAttribute('aria-label') ?? '|')
      }
    }
    return drawn
  }

  /** Tells the editor its toolbar is now this wide, and runs the frame that follows. */
  async function resize(root: Element, width: number, frame = true): Promise<void> {
    toolbarWidth = width
    const box = root.querySelector('.kit-markdown-editor__tools')
    const watcher = WidthWatcher.made.find((made) => box && made.watched.includes(box))
    watcher?.hear([{ contentRect: new DOMRect(0, 0, width, 40) } as ResizeObserverEntry], watcher)
    if (frame) {
      const due = [...frames.values()]
      frames.clear()
      for (const run of due) {
        run(0)
      }
    }
    await nextTick()
  }

  const INLINE = ['Bold', 'Italic', 'Strikethrough', 'Code']
  const BLOCKS = ['Heading 2', 'Heading 3', 'Quote', 'Bulleted list', 'Numbered list']

  it('starts a row at a group rather than leave the link alone, the separator going', async () => {
    // Eleven of the twelve tools fit in 500 pixels: the browser would leave the link by itself.
    const { wrapper } = await alone({ modelValue: '' })
    expect(rows(wrapper.element)).toEqual([
      INLINE,
      [...BLOCKS, 'Code block', 'Divider', '|', 'Link'],
    ])
    expect(wrapper.get('.kit-markdown-editor__tools').classes()).toContain('is-balanced')
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('chooses the rows again a frame after the width changes, and only when it does', async () => {
    const { wrapper } = await alone({ modelValue: '' })
    await resize(wrapper.element, 300)
    expect(rows(wrapper.element)).toEqual([
      [...INLINE, '|', 'Heading 2', 'Heading 3'],
      ['Quote', 'Bulleted list', 'Numbered list', 'Code block', 'Divider', '|', 'Link'],
    ])
    // The same width again asks for no frame.
    await resize(wrapper.element, 300, false)
    expect(frames.size).toBe(0)
    // A second change before the frame runs takes the first one's place.
    await resize(wrapper.element, 480, false)
    await resize(wrapper.element, 600)
    expect(rows(wrapper.element)).toEqual([
      [...INLINE, '|', ...BLOCKS, 'Code block', 'Divider', '|', 'Link'],
    ])
    expect(wrapper.get('.kit-markdown-editor__tools').classes()).not.toContain('is-balanced')
  })

  it('keeps the rows as they are when a new width chooses the same', async () => {
    const { wrapper } = await alone({ modelValue: '' })
    const before = wrapper.get('.kit-markdown-editor__tools').element.innerHTML
    await resize(wrapper.element, 480)
    expect(wrapper.get('.kit-markdown-editor__tools').element.innerHTML).toBe(before)
  })

  it('lets the toolbar go when the profile takes it away', async () => {
    const { wrapper } = await alone({ modelValue: '' })
    const box = wrapper.get('.kit-markdown-editor__tools').element
    const watcher = WidthWatcher.made.find((made) => made.watched.includes(box))
    await wrapper.setProps({ profile: 'plain' })
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(false)
    expect(watcher?.watched).toEqual([])
  })

  it('stops hearing the width, and drops a frame still to run, as it goes', async () => {
    // Unmounted here, so not kept for the cleanup to unmount again.
    const wrapper = mount(KitMarkdownEditor, {
      props: { modelValue: '', label: 'Message' },
      attachTo: document.body,
    })
    await nextTick()
    const box = wrapper.get('.kit-markdown-editor__tools').element
    const watcher = WidthWatcher.made.find((made) => made.watched.includes(box))
    await resize(wrapper.element, 300, false)
    expect(frames.size).toBe(1)
    wrapper.unmount()
    expect(frames.size).toBe(0)
    expect(watcher?.disconnected).toBe(true)
  })
})
