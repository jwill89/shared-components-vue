import { afterEach, describe, expect, it, vi } from 'vitest'
import { Mark, Node, type AnyExtension, type JSONContent } from '@tiptap/core'
import { createEngine, type Engine } from '../editor/engine'
import type { KitEditorDialect, KitEditorProfile } from '../editor/writer'
import { soon } from '../../shared/test/web/wait.js'
import { documentFlat, oracleFlat } from './discordOracle'

const made: Engine[] = []

afterEach(() => {
  made.splice(0).forEach((engine) => engine.destroy())
  document.body.replaceChildren()
})

function engine(
  dialect: KitEditorDialect,
  content = '',
  profile: KitEditorProfile = 'full',
  extensions: AnyExtension[] = [],
  addresses: readonly string[] = [],
): Engine {
  const element = document.createElement('div')
  document.body.append(element)
  const built = createEngine({
    element,
    dialect,
    profile,
    content,
    extensions,
    addresses: () => addresses,
    names: () => ({}),
    placeholder: '',
    attributes: () => ({}),
    onUpdate: () => undefined,
    onTransaction: () => undefined,
    onFocus: () => undefined,
    onBlur: () => undefined,
  })
  made.push(built)
  return built
}

/** Each text, read and written back, comes back as it was written. */
function roundTrip(dialect: KitEditorDialect, texts: readonly string[]): void {
  for (const text of texts) {
    expect({ text, written: engine(dialect, text).write() }).toEqual({ text, written: text })
  }
}

const COMMONMARK = [
  '# Title\n\n## Part',
  'Some **bold**, *italic*, ~~gone~~ and `code`.',
  '**bold *both* bold** and ***both*** and *italic **bold** italic*',
  '- a\n- b\n  - c',
  '3. three\n4. four',
  '- a\n\n  second\n- b',
  '> quote\n> more\n>\n> after',
  '```js\nlet a = 1\n```',
  '````\n```\n````',
  '---',
  '[link](https://x.y "a title") and <https://x.y> and <mailto:a@x.y>',
  '![alt](https://x.y/a.png) stays as it is written',
  '| a | b |\n| --- | --- |\n| 1 | 2 |',
  'a\\\nb',
  'one line\nand the next',
  '\\# not a heading\n\n1\\. not a list\n\n\\- not an item\n\n\\> not a quote',
  '\\*not italic\\* and snake_case and a & b and \\&amp; and 2 < 3',
  '\\[not a link](x) and \\<b> and \\~not\\~',
  '`` a `b` `` and `` `x` ``',
  '- [ ] to do\n- [x] done\n- [X] done in capitals',
  '1. [ ] first\n2. [x] **second**',
  '- [ ] task\n\n  more\n- [x] next',
  '- [ ] outer\n  - [x] inner',
  '- a\n- [ ] mixed\n- b',
]

const DISCORD = [
  '# H1\n## H2\n### H3',
  '-# small print',
  '**b** *i* __u__ ~~s~~ ||sp|| `c`',
  '***a* b** _**a** b_ __*ui*__ **__bu__**',
  '- a\n  - b\n- c',
  '1. one\n2. two',
  '> q\n> r\nafter',
  '>>> rest\n\nof it',
  'a\n\nb\n\n\nc',
  '```js\ncode\n```',
  '<@1> <@&2> <#3> <:wave:4> <a:spin:5> <t:1700000000:R> </ping:6> @everyone <id:customize>',
  'https://x.y <https://x.y> [m](https://x.y) [t](https://x.y "a title")',
  '[m](<https://x.y>) [m](https://x.y/a_(b)) [m](<https://x.y/a_(b>) https://x.y/a_(b).',
  '**https://x.y** ||<https://x.y>|| **see https://x.y now**',
  'https://x.y/a_ **https://x.y/a_** `https://x.y` **`c`**',
  '\\*not\\* \\_not\\_ snake_case \\||not\\|| \\<@1> \\@everyone \\~~not\\~~',
  '\\# not\n\\-# not\n\\> not\n\\- not\n1\\. not',
  'https\\://x.y is not a link',
  '- [ ] a task is words\n- [x] in Discord',
]

describe('the CommonMark dialect', () => {
  it('writes back every construct as it was read', () => {
    roundTrip('commonmark', COMMONMARK)
  })

  it('reads every way of writing a mark, and writes each one way', () => {
    expect(engine('commonmark', '__bold__ and _italic_ and +++').write()).toBe(
      '**bold** and *italic* and +++',
    )
    expect(engine('commonmark', '* a\n* b').write()).toBe('- a\n- b')
    expect(engine('commonmark', 'a  \nb').write()).toBe('a\\\nb')
  })

  it('reads what it writes as it was, whatever the marks', () => {
    const docs: JSONContent[] = [
      paragraph(
        text('a', ['italic', 'bold']),
        text(' b', ['italic']),
        text(' c '),
        text('code', ['code', 'bold']),
      ),
      // Marks CommonMark can't open hard after a word, which it writes as their HTML.
      paragraph(
        text('c'),
        text('"*quoted*"', ['bold']),
        { type: 'hardBreak', marks: [{ type: 'bold' }] },
        text('[x] & <y>', ['bold']),
        text('s and a'),
        text('(note)', ['italic']),
        text('s'),
      ),
      paragraph(text('*-#>|~_`[]<&', [])),
    ]
    for (const doc of docs) {
      const first = engine('commonmark')
      first.editor.commands.setContent(doc)
      const written = first.write()
      expect(engine('commonmark', written).editor.getJSON()).toEqual(first.editor.getJSON())
    }
  })

  it('keeps a task’s box as it is written, ahead of its words, and brackets typed as words', () => {
    const task: JSONContent = engine('commonmark', '- [x] **done**').editor.getJSON()
    expect(task.content?.[0]?.content?.[0]?.content).toEqual([
      {
        type: 'paragraph',
        content: [
          { type: 'markdownSource', attrs: { raw: '[x]' } },
          text(' '),
          text('done', ['bold']),
        ],
      },
    ])
    const typed = engine('commonmark')
    typed.editor.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('[ ] words')] }] },
          ],
        },
      ],
    })
    expect(typed.write()).toBe('- \\[ ] words')
  })

  it('leaves the spaces at a mark’s ends outside it, where CommonMark reads it', () => {
    const spaced = engine('commonmark')
    spaced.editor.commands.setContent(paragraph(text('lead ', ['bold']), text('trail')))
    expect(spaced.write()).toBe('**lead** trail')
  })

  it('leaves out blank lines, which CommonMark has no way to keep', () => {
    const blank = engine('commonmark')
    blank.editor.commands.setContent({
      type: 'doc',
      content: [
        { type: 'paragraph' },
        paragraph(text('a')),
        { type: 'paragraph' },
        paragraph(text('b')),
      ],
    })
    expect(blank.write()).toBe('a\n\nb')
  })
})

function text(
  words: string,
  marks: string[] = [],
  attrs: Record<string, unknown> = {},
): JSONContent {
  return {
    type: 'text',
    text: words,
    ...(marks.length
      ? { marks: marks.map((type) => (type === 'link' ? { type, attrs } : { type })) }
      : {}),
  }
}

function paragraph(...content: JSONContent[]): JSONContent {
  return { type: 'doc', content: [{ type: 'paragraph', content }] }
}

describe('the Discord dialect', () => {
  it('writes back every construct as it was read', () => {
    roundTrip('discord', DISCORD)
  })

  it('writes what Discord reads as the editor shows it', () => {
    for (const text of DISCORD) {
      const read = engine('discord', text)
      expect({ text, read: oracleFlat(read.write()) }).toEqual({
        text,
        read: documentFlat(read.editor.getJSON()),
      })
    }
  })

  it('writes bold as stars and underline as underscores, never one for the other', () => {
    const marked = engine('discord')
    marked.editor.commands.setContent(
      paragraph(text('bold', ['bold']), text(' and '), text('under', ['underline'])),
    )
    expect(marked.write()).toBe('**bold** and __under__')
    expect(engine('discord', '__under__').editor.getJSON().content[0]?.content?.[0]?.marks).toEqual(
      [{ type: 'underline' }],
    )
  })

  it('writes any run of marks so Discord reads them as they show', () => {
    const docs: JSONContent[] = [
      paragraph(text('a', ['italic', 'bold']), text(' b', ['italic'])),
      paragraph(text('a', ['bold', 'italic']), text(' b', ['bold'])),
      paragraph(text('x', ['bold', 'italic', 'underline', 'strike', 'spoiler'])),
      paragraph(text('lead ', ['bold']), text('trail')),
      paragraph(text('code', ['code', 'bold']), text(' after')),
      paragraph(
        text('in ', ['link'], { href: 'https://x.y' }),
        text('bold', ['link', 'bold'], { href: 'https://x.y' }),
      ),
      paragraph(text('* - # > | ~ _ ` [x](https://x.y) <@1> @here a||b ~~c~~')),
      paragraph(text('un'), text('believ', ['italic']), text('able')),
      paragraph(text('a|'), text('b', ['spoiler'])),
    ]
    for (const doc of docs) {
      const marked = engine('discord')
      marked.editor.commands.setContent(doc)
      const written = marked.write()
      expect({ written, read: oracleFlat(written) }).toEqual({
        written,
        read: documentFlat(marked.editor.getJSON()),
      })
    }
  })

  it('writes a quote to the end only where it ends the text', () => {
    const quoted = engine('discord', '>>> a\nb')
    expect(quoted.write()).toBe('>>> a\nb')
    quoted.editor.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'blockquote',
          attrs: { toEnd: true },
          content: [{ type: 'paragraph', content: [text('a')] }],
        },
        { type: 'paragraph', content: [text('c')] },
      ],
    })
    expect(quoted.write()).toBe('> a\nc')
  })
})

describe('a profile', () => {
  it('takes marks only on one line, for a title', () => {
    const words = '**Big** <@1> news\n# not a heading, [x](https://y) <https://x.y>'
    const title = engine('discord', words, 'inline')
    expect(title.write()).toBe(words.replace('\n', ' '))
    const commonmark = engine('commonmark', '# A **title**\n\nwith more', 'inline')
    expect(commonmark.write()).toBe('A **title** with more')
  })

  it('takes plain text as it is, for a footer', () => {
    const footer = engine('discord', '**not bold**\n<@1>', 'plain')
    expect(footer.write()).toBe('**not bold**\n<@1>')
    expect(footer.editor.isActive('bold')).toBe(false)
  })
})

/** A paste of `text`, and of `html` where its source had formatting, as a browser sends one. */
function paste(target: Engine, text: string, html = ''): void {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  const held: Record<string, string> = { 'text/plain': text, ...(html && { 'text/html': html }) }
  Object.defineProperty(event, 'clipboardData', {
    value: {
      types: Object.keys(held),
      files: [],
      getData: (type: string) => held[type] ?? '',
    },
  })
  target.editor.view.dom.dispatchEvent(event)
}

/** Types `words` a character at a time, as the view takes text input, so the typing rules run. */
function type(target: Engine, words: string): void {
  const { view } = target.editor
  for (const ch of words) {
    const { from, to } = view.state.selection
    const insert = () => view.state.tr.insertText(ch, from, to)
    if (!view.someProp('handleTextInput', (f) => f(view, from, to, ch, insert))) {
      view.dispatch(insert())
    }
  }
}

/** What `words`, typed into an empty editor in the Discord dialect, are written as. */
function typed(words: string): string {
  const target = engine('discord')
  type(target, words)
  return target.write()
}

/** Typed into each dialect, each of these is written as it was typed, and shows as it reads. */
const TYPED: Record<KitEditorDialect, string[]> = {
  discord: [
    '**b** *i* __u__ ~~s~~ ||sp|| `c`',
    '***bi*** ***a* b** **a *b* c** ||**a**|| ||~~a~~||',
    '__snake_case__ ~~a~b~~ ||a|b||',
    '**`c`** *see `c`* ***`c`*** ||`c`|| [`c`](https://x.y) d',
    '``a`b`` `` ` `` c',
    '(**b**) "*q*" **b**, *i*. un**believ**able',
    '**Hosted by <@1>** a **<@1>** b',
    '__by <@1> and <@2>__ ||<@1> won|| ~~<@1>~~ *by <@1>*',
    'https://x.y',
    'Read https://x.y/a?b=1&c=2.',
    '(https://x.y), https://x.y/a_(b) and (https://x.y/a_(b))',
    'https://x.y/a_ https://x.y/a** https://x.y/a! https://x.y/a? https://x.y/a~~',
    '(https://x.y/v)**now** (https://x.y/v)||now||, (see https://x.y/v)*now*',
    '(https://x.y/v),then (https://x.y).Then (**https://x.y/v**)__b__',
    'https://x.y/((a)) and https://x.y?u=https://z.w/b&c',
    '**https://x.y/a_** *https://x.y/a* ***https://x.y/a*** ~~https://x.y/a~~',
    '||https://x.y/a_|| __https://x.y/a_b__ 5 https://x.y/a* b',
    'https://x.y/_a_/__b__/c',
    '<https://x.y>',
    '<https://x.y>, <https://x.y/a_(b)>b',
    '[words](https://x.y) then [**b** c](https://x.y "a title")',
    '[quiet](<https://x.y>) [wiki](https://x.y/a_(b)) [two](https://x.y/((b)))',
    'a <https://x.y and',
    '<**b**> <`a`>',
    '**https://x.y** ||<https://x.y>|| *see <https://x.y>*',
    '# <https://x.y>',
    '- [a](https://x.y)',
    '<:_wave_:4> snake_case_name',
    '>>> to the end',
  ],
  commonmark: [
    '**b** *i* ~~s~~ `c`',
    '***bi*** **a *b* c** (**b**) "*q*"',
    '<https://x.y> <mailto:a@x.y>',
    '[words](https://x.y) and [**b**](/page "a title")',
    'see ![alt](https://x.y/a.png)',
    '![alt](https://x.y/a.png)',
  ],
}

describe('Markdown typed out', () => {
  it('takes its form as its last sign is typed, and is written as it was', () => {
    for (const dialect of ['discord', 'commonmark'] as const) {
      for (const text of TYPED[dialect]) {
        const target = engine(dialect)
        type(target, text)
        const written = target.write()
        expect({ text, written }).toEqual({ text, written: text })
        const { content } = target.editor.getJSON()
        expect({ text, content }).toEqual({
          text,
          content: engine(dialect, text).editor.getJSON().content,
        })
        if (dialect === 'discord') {
          expect({ text, read: oracleFlat(written) }).toEqual({
            text,
            read: documentFlat(target.editor.getJSON()),
          })
        }
      }
    }
  })

  it('stays words in code, inside a word, or where a sign stands alone', () => {
    for (const text of [
      '`a **b** _c_ ||d||`',
      '`https://x.y` `<https://x.y>` `[a](https://x.y)`',
      'run `https://x.y/b and more` now',
    ]) {
      expect({ text, written: typed(text) }).toEqual({ text, written: text })
    }
    expect(typed('2*3*4 and 5 * 3 * 2')).toBe('2\\*3\\*4 and 5 \\* 3 \\* 2')
    expect(typed('[a](/page)')).toBe('\\[a](/page)')
    // A backtick inside a word opens no code.
    expect(typed('it`s **b** at https://x.y')).toBe('it\\`s **b** at https://x.y')
    // Nor is a quote to the end of the message one inside another quote.
    expect(typed('> >>> a')).toBe('> \\>>> a')
    const code = engine('discord', '```\n\n```')
    type(code, 'https://x.y **b**')
    expect(code.write()).toBe('```\nhttps://x.y **b**\n```')
  })

  it('leaves what follows a mark or a link outside it', () => {
    for (const text of [
      '***a*** b',
      '||**a**|| b',
      '**a *b* c** d',
      '[**a**](https://x.y) b',
      '[a](https://x.y)b c',
      '<https://x.y>b c',
      'https://x.y b c',
    ]) {
      expect({ text, written: typed(text) }).toEqual({ text, written: text })
    }
  })

  it('keeps a mark with more signs at one end than the other, those too many outside it', () => {
    for (const [text, written] of [
      ['*note**', '*note*\\*'],
      ['**note*** and', '**note**\\* and'],
      ['***note**', '\\***note**'],
      ['_note__', '*note*\\_'],
      ['*wow!** Come and see **this**', '*wow!*\\* Come and see **this**'],
    ] as const) {
      expect({ text, written: engine('discord', text).write() }).toEqual({ text, written })
      expect(oracleFlat(written)).toEqual(oracleFlat(text))
    }
  })

  it('leaves a bracket to the address it is typed in', () => {
    const text = 'https://x.y/v[w](https://x.y)'
    const written = typed(text)
    expect(oracleFlat(written)).toEqual(oracleFlat(text))
  })

  it('means what Discord reads, whatever sign stands beside an address', () => {
    // Not a backslash: typed, it is one, where Discord's own box would take it as an escape.
    for (const sign of '_*~|!?>-+=&#%$@^`{}[](),.;:"\'/') {
      for (const text of [
        `https://x.y${sign}`,
        `https://x.y/a${sign} b`,
        `https://x.y/a${sign}b${sign}${sign} c`,
        `<https://x.y/a${sign}> b`,
        `[a](https://x.y/a${sign}) b`,
        `${sign}https://x.y/a${sign} b`,
        `${sign}${sign}https://x.y/a${sign}${sign} b`,
      ]) {
        const target = engine('discord')
        type(target, text)
        const read = oracleFlat(target.write())
        expect({ text, read }).toEqual({ text, read: oracleFlat(text) })
        expect({ text, read }).toEqual({ text, read: documentFlat(target.editor.getJSON()) })
      }
    }
  })

  it('takes its form on a later line of the same block', () => {
    const target = engine('commonmark', 'a')
    target.editor.commands.setTextSelection(2)
    target.editor.commands.setHardBreak()
    type(target, '**b** [c](https://x.y)')
    expect(target.write()).toBe('a\\\n**b** [c](https://x.y)')
  })

  it('takes no sign in code for one that opens a mark or a link', () => {
    for (const text of ['`(*b` c* d', '`(*b`* c', '`[a`](https://x.y) b', '``a (`b`` **c** d']) {
      const written = typed(text)
      expect({ text, read: oracleFlat(written) }).toEqual({ text, read: oracleFlat(text) })
    }
  })

  it('leaves words the dialect reads as neither a link nor a piece of the line', () => {
    const html = engine('commonmark')
    type(html, 'a <b> [b][c]')
    expect(html.write()).toBe('a \\<b> \\[b]\\[c]')
    // An app's image, a block of its own, has no place among a line's words.
    const Image = Node.create({
      name: 'image',
      group: 'block',
      atom: true,
      renderHTML: () => ['img'],
      markdownTokenName: 'image',
      parseMarkdown: (_token, helpers) => helpers.createNode('image'),
    })
    const image = engine('commonmark', '', 'full', [Image])
    type(image, '![a](https://x.y/a.png)')
    expect(image.write()).toBe('!\\[a](https://x.y/a.png)')
  })

  it('leaves an app’s own mark to its own typing rules', () => {
    const Bold = Mark.create({ name: 'bold', renderHTML: () => ['b', 0] })
    const own = engine('commonmark', '', 'full', [Bold])
    type(own, '**b** *i*')
    expect(own.write()).toBe('\\*\\*b\\*\\* *i*')
    const Italic = Mark.create({ name: 'italic', renderHTML: () => ['i', 0] })
    const other = engine('commonmark', '', 'full', [Italic])
    type(other, '*`c`* **b**')
    expect(other.write()).toBe('\\*`c`\\* **b**')
  })
})

describe('a bare address in the Discord dialect', () => {
  /** The addresses the text links to, each with the words it is on. */
  const links = (target: Engine): [string, unknown][] => {
    const found: [string, unknown][] = []
    target.editor.state.doc.descendants((node) => {
      const link = node.marks.find((mark) => mark.type.name === 'link')
      if (link) {
        found.push([node.text ?? '', link.attrs.href])
      }
    })
    return found
  }
  const at = (target: Engine, position: number): void => {
    target.editor.commands.setTextSelection(position)
  }

  it('is a link as it is typed, and follows its words as they change', () => {
    const target = engine('discord')
    type(target, 'see https://x.y/a')
    expect(links(target)).toEqual([['https://x.y/a', 'https://x.y/a']])
    type(target, 'b.')
    expect(links(target)).toEqual([['https://x.y/ab', 'https://x.y/ab']])
    at(target, 13)
    type(target, 'z')
    expect(target.write()).toBe('see https://zx.y/ab.')
    expect(links(target)).toEqual([['https://zx.y/ab', 'https://zx.y/ab']])
    // A space through it leaves the link on what is still the address.
    at(target, 17)
    type(target, ' ')
    expect(links(target)).toEqual([['https://zx.y', 'https://zx.y']])
    target.editor.commands.deleteRange({ from: 5, to: 8 })
    expect(links(target)).toEqual([])
  })

  it('follows one between angle brackets, and one the Link tool put in', () => {
    const angle = engine('discord', '<https://x.y>')
    at(angle, 10)
    type(angle, 'a')
    expect(angle.write()).toBe('<https://xa.y>')
    const tool = engine('discord')
    const href = 'https://x.y'
    tool.editor.commands.insertContent({
      type: 'text',
      text: href,
      marks: [{ type: 'link', attrs: { href } }],
    })
    at(tool, 10)
    type(tool, 'a')
    expect(tool.write()).toBe('https://xa.y')
  })

  it('goes in angle brackets where what follows it would be read as part of it', () => {
    const beside = engine('discord', 'https://x.y')
    beside.editor.commands.insertContentAt(12, [{ type: 'text', text: 'b' }], {
      updateSelection: false,
    })
    expect(beside.write()).toBe('https://x.yb')
    const document = (next: JSONContent): string => {
      const target = engine('discord')
      const href = 'https://x.y/a'
      const link = { type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }
      target.editor
        .chain()
        .setMeta('preventAutolink', true)
        .insertContent([link, next, { type: 'text', text: ' c' }])
        .run()
      const written = target.write()
      expect(oracleFlat(written)).toEqual(documentFlat(target.editor.getJSON()))
      return written
    }
    expect(document({ type: 'text', text: 'b' })).toBe('<https://x.y/a>b c')
    expect(document({ type: 'text', text: 'b', marks: [{ type: 'bold' }] })).toBe(
      '<https://x.y/a>**b** c',
    )
    expect(document({ type: 'text', text: '.' })).toBe('https://x.y/a. c')
  })

  it('is code alone where it is made code, as is no link on other words', () => {
    const target = engine('discord', 'https://x.y')
    target.editor.chain().selectAll().toggleCode().run()
    expect(target.write()).toBe('`https://x.y`')
    expect(links(target)).toEqual([])
    // Of one made code in part, the rest is the address Discord reads.
    const part = engine('discord', 'https://x.y/a')
    part.editor.chain().setTextSelection({ from: 13, to: 14 }).toggleCode().run()
    expect(part.write()).toBe('<https://x.y/>[`a`](https://x.y/a)')
    const words = engine('discord', '[a](https://x.y)')
    words.editor.chain().selectAll().toggleCode().toggleBold().run()
    expect(words.write()).toBe('[**`a`**](https://x.y)')
  })

  it('is left as words where it was read as words, or its link taken off', () => {
    const words = engine('discord', 'https\\://x.y is not a link')
    at(words, words.editor.state.doc.content.size - 1)
    type(words, '. So')
    expect(words.write()).toBe('https\\://x.y is not a link. So')
    const unlinked = engine('discord', 'https://x.y and')
    unlinked.editor.chain().setTextSelection(3).extendMarkRange('link').unsetLink().run()
    expect(unlinked.write()).toBe('https\\://x.y and')
    const pasted = engine('discord')
    paste(pasted, 'https\\://x.y')
    expect(pasted.write()).toBe('https\\://x.y')
    // Undone, one in angle brackets stands between them as it was before the last was typed.
    const undone = engine('discord')
    type(undone, '<https://x.y>')
    undone.editor.commands.undoInputRule()
    expect(undone.write()).toBe('<<https://x.y>>')
  })

  it('is a link in text pasted as plain text, and in a copy keeps how it was written', () => {
    const plain = engine('discord')
    plain.editor.view.pasteText('at https://x.y')
    expect(plain.write()).toBe('at https://x.y')
    const copied = engine('discord', '<https://x.y>').editor.getHTML()
    const back = engine('discord')
    paste(back, 'unread', copied.replace('<p', '<p data-pm-slice="1 1 []"'))
    expect(back.write()).toBe('<https://x.y>')
  })

  it('waits for a word being composed, and is made once that ends', async () => {
    const composed = (target: Engine): void => {
      target.editor.view.dom.dispatchEvent(new Event('compositionend', { bubbles: true }))
    }
    // One that leaves no address changes nothing, and the editor may be gone by then.
    const wordless = engine('discord', 'words')
    const dispatched = vi.spyOn(wordless.editor.view, 'dispatch')
    composed(wordless)
    const gone = engine('discord', 'words')
    composed(gone)
    made.splice(made.indexOf(gone), 1)
    gone.destroy()

    const target = engine('discord')
    const { view } = target.editor
    const composing = vi.spyOn(view, 'composing', 'get').mockReturnValue(true)
    view.dispatch(view.state.tr.insertText('https://x.y'))
    expect(links(target)).toEqual([])
    composing.mockRestore()
    composed(target)
    await soon(() => {
      expect(links(target)).toEqual([['https://x.y', 'https://x.y']])
    })
    expect(dispatched).not.toHaveBeenCalled()
  })
})

describe('a word the app puts an address in the place of', () => {
  const ADDRESSES = ['$URL', '$VIDEO_URL', '{link}']
  const filled = (text: string): string =>
    text.replace(/\$URL|\$VIDEO_URL|\{link\}/g, 'https://x.y/v')
  const TEXTS = [
    '[Watch]($URL)',
    '[$TITLE](<$URL>) now',
    '[Watch]($VIDEO_URL "a title") and [**b** `c`]({link})',
    '**$STREAMER** is live: $URL',
    '$URL. ($URL) $URL, "$URL" {link}: <$URL>',
    '**$URL** ||<$URL>|| *see $URL*',
    '$URL?t=10 $URL/a_ [at]($URL?t=10) $URL/*a* b',
    '- [Watch]($URL)',
    '`$URL` `[a]($URL)`',
  ]
  const open = (content = ''): Engine => engine('discord', content, 'full', [], ADDRESSES)

  it('is an address, typed or read, and is written as it was', () => {
    for (const text of TEXTS) {
      const target = open()
      type(target, text)
      const typed = target.write()
      expect({ text, typed, read: open(text).write() }).toEqual({ text, typed: text, read: text })
      const shown = JSON.parse(filled(JSON.stringify(target.editor.getJSON()))) as JSONContent
      expect({ text, shown: documentFlat(shown) }).toEqual({
        text,
        shown: oracleFlat(filled(text)),
      })
    }
  })

  it('is words where none is named, and no link’s address where its words hold one', () => {
    expect(typed('[Watch]($URL) $URL')).toBe('\\[Watch]($URL) $URL')
    // Discord shows a link whose words hold an address as it is written.
    const target = open()
    type(target, '[$URL]($URL)')
    expect(target.write()).toBe('[$URL]($URL)')
  })

  it('goes in angle brackets where what follows it would be read as part of it', () => {
    const target = open('$URL')
    target.editor
      .chain()
      .setMeta('preventAutolink', true)
      .insertContentAt(5, { type: 'text', text: 'b', marks: [{ type: 'bold' }] })
      .run()
    expect(target.write()).toBe('<$URL>**b**')
  })

  it('is a link’s address in the CommonMark dialect too', () => {
    const target = engine('commonmark', '', 'full', [], ADDRESSES)
    type(target, '[Watch]($URL) $URL')
    expect(target.write()).toBe('[Watch]($URL) $URL')
  })
})

describe('a Discord token typed out', () => {
  it('goes in as the token, wherever it stands in the line', () => {
    for (const text of [
      '<@328063982361509889>',
      'Hosted by <@!1>, for <@&2> in <#3>',
      '<:wave:4> <a:spin:5> <t:1700000000:R> </ping group:6> <id:customize>',
      'mid<@1>word',
      '- <@1>',
    ]) {
      expect({ text, written: typed(text) }).toEqual({ text, written: text })
    }
    const mention = engine('discord')
    type(mention, 'Hi <@1>')
    expect(mention.editor.getJSON().content[0]?.content?.[1]).toEqual({
      type: 'discordToken',
      attrs: { raw: '<@1>' },
    })
  })

  it('keeps the marks it is typed in', () => {
    const bold = engine('discord')
    bold.editor.commands.toggleBold()
    type(bold, 'by <@1> now')
    expect(bold.write()).toBe('**by <@1> now**')
  })

  it('stays as typed in code, and where it is no token', () => {
    expect(typed('`<@1>`')).toBe('`<@1>`')
    expect(typed('say `hi <@1>` or <@2>')).toBe('say `hi <@1>` or <@2>')
    const block = engine('discord', '```\n\n```')
    type(block, '<@1>')
    expect(block.write()).toBe('```\n<@1>\n```')
    expect(typed('<@Sam> <nope> 1 < 2 > 0')).toBe('<@Sam> <nope> 1 < 2 > 0')
  })

  it('is made of words read as words once its last sign is typed again', () => {
    const words = engine('discord', 'by \\<@1>')
    expect(words.write()).toBe('by \\<@1>')
    const end = words.editor.state.doc.content.size - 1
    words.editor.commands.setTextSelection(end)
    words.editor.commands.deleteRange({ from: end - 1, to: end })
    type(words, '>')
    expect(words.write()).toBe('by <@1>')
  })

  it('is put back as words by Backspace straight after, as any typing rule is', () => {
    const target = engine('discord')
    type(target, '<@1>')
    expect(target.editor.commands.undoInputRule()).toBe(true)
    expect(target.write()).toBe('\\<@1>')
  })

  it('stays words in a title, which reads no token', () => {
    const title = engine('discord', '', 'inline')
    type(title, 'For <@1>')
    expect(title.write()).toBe('For <@1>')
    expect(title.editor.getText()).toBe('For <@1>')
  })
})

describe('a mark round a Discord token', () => {
  it('closes round one already in the text', () => {
    const target = engine('discord', 'by <@1>')
    target.editor.commands.setTextSelection(1)
    type(target, '**')
    target.editor.commands.setTextSelection(target.editor.state.doc.content.size - 1)
    type(target, '**')
    expect(target.write()).toBe('**by <@1>**')
  })

  it('writes one in code as Discord shows it there, as it is written', () => {
    const tool = engine('discord', 'hi <@1> b')
    tool.editor.commands.selectAll()
    tool.editor.commands.toggleCode()
    expect(tool.write()).toBe('`hi <@1> b`')
    const image = engine('commonmark', 'see ![alt](https://x.y/a.png)')
    image.editor.commands.selectAll()
    image.editor.commands.toggleCode()
    expect(image.write()).toBe('`see ![alt](https://x.y/a.png)`')
  })
})

describe('pasted and copied text', () => {
  it('reads pasted text as the dialect’s Markdown', () => {
    const discord = engine('discord')
    paste(discord, '**bold** <@1>\n- item')
    expect(discord.write()).toBe('**bold** <@1>\n- item')
    const commonmark = engine('commonmark')
    paste(commonmark, '## Part\n\n*so*')
    expect(commonmark.write()).toBe('## Part\n\n*so*')
    const tasks = engine('commonmark')
    paste(tasks, '- [ ] to do\n- [x] done')
    expect(tasks.write()).toBe('- [ ] to do\n- [x] done')
  })

  it('reads a pasted numbered list, quoted list and code span as written, and nothing reads them again', () => {
    const PASTED: Record<KitEditorDialect, string[]> = {
      commonmark: [
        '1. **bold** first\n2. [ ] task',
        '> - quoted',
        '`` `x` `` and \\*\\*not bold\\*\\* and \\~not\\~',
      ],
      discord: [
        '1. **bold** first\n2. second',
        '> - quoted',
        '`` `x` `` and \\*not\\* \\_not\\_ \\||not\\|| \\~~not\\~~',
      ],
    }
    for (const dialect of ['commonmark', 'discord'] as const) {
      for (const text of PASTED[dialect]) {
        const pasted = engine(dialect)
        paste(pasted, text)
        const written = pasted.write()
        expect({ text, written }).toEqual({ text, written: text })
        if (dialect === 'discord') {
          expect({ text, read: oracleFlat(written) }).toEqual({
            text,
            read: documentFlat(pasted.editor.getJSON()),
          })
        }
      }
    }
  })

  it('puts a pasted quote or list in whole, and joins a pasted line’s words to the line', () => {
    const into = (dialect: KitEditorDialect, start: string, at: number, text: string): string => {
      const target = engine(dialect, start)
      target.editor.commands.setTextSelection(at)
      paste(target, text)
      return target.write()
    }
    // Into the middle of a line, a list or a quote splits it, and a line's words join it.
    expect(into('commonmark', 'ab', 2, '- two')).toBe('a\n\n- two\n\nb')
    expect(into('commonmark', 'ab', 2, '**b** and\n\n> - c')).toBe('a**b** and\n\n> - c\n\nb')
    expect(into('discord', 'ab', 2, '> - quoted')).toBe('a\n> - quoted\nb')
    expect(into('commonmark', 'ab', 2, '---')).toBe('a\n\n---\n\nb')
    // Into a list, a list's items join it; into a quote, a list goes in the quote.
    expect(into('commonmark', '- one', 6, '- two\n- three')).toBe('- onetwo\n- three')
    expect(into('discord', '> one', 5, '- two')).toBe('> one\n> - two')
    // Over the whole text, the text pasted takes its place.
    const all = engine('commonmark', 'old')
    all.editor.commands.selectAll()
    paste(all, '> - quoted')
    expect(all.write()).toBe('> - quoted')
  })

  it('takes text pasted as plain text as it is', () => {
    const pasted = engine('discord')
    pasted.editor.view.pasteText('a <@1>')
    expect(pasted.write()).toBe('a \\<@1>')
    const plain = engine('commonmark', '', 'plain')
    paste(plain, '**stays**\nas typed')
    expect(plain.write()).toBe('**stays**\nas typed')
  })

  it('reads pasted HTML through its own pieces', () => {
    const pasted = engine('discord')
    pasted.editor.view.pasteHTML(
      '<p><strong>bold</strong> and <u>under</u> and <script>x</script></p>',
    )
    expect(pasted.write()).toBe('**bold** and __under__ and')
  })

  it('reads a token in pasted HTML, but none in its code or copied as words from an editor', () => {
    const pasted = (html: string): string => {
      const target = engine('discord', 'x ')
      target.editor.commands.setTextSelection(target.editor.state.doc.content.size - 1)
      paste(target, 'unread', html)
      return target.write()
    }
    expect(pasted('<p>by <b>&lt;@1&gt;</b> and &lt;#2&gt;</p><p>&lt;@&amp;3&gt; too</p>')).toBe(
      'x by **<@1>** and <#2>\n<@&3> too',
    )
    expect(pasted('<p>[a](https://x.y) &lt;https://x.y&gt; https://x.y [b](/page)</p>')).toBe(
      'x [a](https://x.y) <https://x.y> https://x.y \\[b](/page)',
    )
    expect(pasted('<p>type <code>&lt;@1&gt;</code></p>')).toBe('x type `<@1>`')
    expect(pasted('<p data-pm-slice="1 1 []">&lt;@1&gt;</p>')).toBe('x \\<@1>')
  })

  it('copies as the dialect’s Markdown', () => {
    const copied = engine('discord', '**bold** __under__ <@1>')
    const serialize = copied.editor.view.someProp('clipboardTextSerializer')
    expect(
      serialize?.(
        copied.editor.state.doc.slice(0, copied.editor.state.doc.content.size),
        copied.editor.view,
      ),
    ).toBe('**bold** __under__ <@1>')
  })
})

describe('an app’s own pieces', () => {
  // A live piece of a page on a line of its own, {{drinks}}, as an app brings one.
  const Widget = Node.create({
    name: 'widget',
    group: 'block',
    atom: true,
    addAttributes: () => ({ name: { default: '' } }),
    parseHTML: () => [{ tag: 'div[data-widget]' }],
    renderHTML: ({ node }) => ['div', { 'data-widget': String(node.attrs.name) }],
    markdownTokenizer: {
      name: 'widget',
      level: 'block',
      start: (src: string) => src.search(/^\{\{\w+\}\}$/m),
      tokenize: (src: string) => {
        const found = /^\{\{(\w+)\}\}(?:\n+|$)/.exec(src)
        return found ? { type: 'widget', raw: found[0], name: found[1] } : undefined
      },
    },
    parseMarkdown: (token, helpers) =>
      helpers.createNode('widget', { name: (token as { name?: string }).name ?? '' }),
    renderMarkdown: (node) => `{{${String(node.attrs?.name ?? '')}}}`,
  })

  // A divider of an app's own, which writes itself with stars.
  const StarRule = Node.create({
    name: 'horizontalRule',
    group: 'block',
    atom: true,
    parseHTML: () => [{ tag: 'hr' }],
    renderHTML: () => ['hr'],
    markdownTokenName: 'hr',
    parseMarkdown: (_token, helpers) => helpers.createNode('horizontalRule'),
    renderMarkdown: () => '***',
  })

  // A word that stands for something, inline, with no Markdown of its own.
  const Badge = Node.create({
    name: 'badge',
    group: 'inline',
    inline: true,
    atom: true,
    parseHTML: () => [{ tag: 'span[data-badge]' }],
    renderHTML: () => ['span', { 'data-badge': '' }, 'badge'],
    renderMarkdown: () => ':badge:',
  })

  const Highlight = Mark.create({
    name: 'highlight',
    parseHTML: () => [{ tag: 'mark' }],
    renderHTML: () => ['mark', 0],
  })

  it('reads and writes an app’s own block by its own Markdown', () => {
    const page = engine('commonmark', 'Before\n\n{{drinks}}\n\nAfter', 'full', [Widget])
    expect(page.editor.getJSON().content[1]).toEqual({
      type: 'widget',
      attrs: { name: 'drinks' },
    })
    expect(page.write()).toBe('Before\n\n{{drinks}}\n\nAfter')
  })

  it('lets an app’s piece take the place of one of the kit’s, and write itself', () => {
    expect(engine('commonmark', 'a\n\n---\n\nb', 'full', [StarRule]).write()).toBe('a\n\n***\n\nb')
  })

  it('writes an app’s inline piece by its Markdown, and an app’s mark by its words alone', () => {
    const page = engine('commonmark', '', 'full', [Badge, Highlight])
    page.editor.commands.setContent(
      paragraph(
        text('a '),
        { type: 'badge' },
        text(' and '),
        text('lit', ['highlight', 'bold']),
        text(' ', ['bold']),
      ),
    )
    expect(page.write()).toBe('a :badge: and **lit**')
  })
})

describe('the writer’s edges', () => {
  it('writes an address with spaces in angle brackets, and a link CommonMark can’t open as HTML', () => {
    expect(engine('commonmark', '[a](<https://x.y/a b>)').write()).toBe('[a](<https://x.y/a b>)')
    const linked = engine('commonmark')
    linked.editor.commands.setContent(
      paragraph(
        text('see'),
        text('[x]', ['bold', 'link'], { href: 'https://x.y/"q"' }),
        text('z', ['bold']),
        text('now'),
      ),
    )
    expect(linked.write()).toBe(
      'see<strong><a href="https://x.y/%22q%22">&#91;x&#93;</a>z</strong>now',
    )
  })

  it('holds Discord’s headings to its three levels, and its lists’ words under their items', () => {
    const page = engine('discord')
    page.editor.commands.setContent({
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 5 }, content: [text('deep')] }],
    })
    expect(page.write()).toBe('### deep')
    roundTrip('discord', ['- a\n  b\n- c', '3. three\n4. four', '```\ncode\n```', '```\n\n```'])
  })

  it('leaves out a line break at either end of a block, and writes one inside', () => {
    const page = engine('commonmark')
    page.editor.commands.setContent(
      paragraph({ type: 'hardBreak' }, text('a'), { type: 'hardBreak' }, text('b'), {
        type: 'hardBreak',
      }),
    )
    expect(page.write()).toBe('a\\\nb')
  })

  it('reads an empty title and an empty footer as one empty line', () => {
    expect(engine('discord', '', 'inline').editor.getJSON()).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    })
    expect(engine('commonmark', '', 'inline').write()).toBe('')
    expect(engine('discord', 'a\n\nb', 'plain').write()).toBe('a\n\nb')
  })
})
