// The editor's engine: TipTap, set up for one dialect and one profile, reading and writing
// Markdown. The CommonMark dialect reads through TipTap's Markdown package, on a `marked` of its
// own (never marked's shared one, so no dialect's rules reach another editor), and the Discord
// dialect through the kit's Discord grammar. Both write through the kit's own writer.
//
// Pasted text is read as the dialect's Markdown and put in as it reads, with nothing reading it
// again; pasted HTML is read through the editor's own pieces; and copied text is written as the
// dialect's Markdown, so a copy pasted into Discord keeps its marks. What is typed is read by
// typing.ts.
import {
  Editor,
  Extension,
  Mark,
  Node,
  flattenExtensions,
  markPasteRule,
  type AnyExtension,
  type Extensions,
  type JSONContent,
} from '@tiptap/core'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import {
  Slice,
  type Fragment,
  type MarkType,
  type Node as ProseMirrorNode,
  type ResolvedPos,
} from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { StarterKit, type StarterKitOptions } from '@tiptap/starter-kit'
import { Marked, type marked } from 'marked'
import { linkRulesFor, parseDiscord, parseInline, type LinkRules } from '../discord/grammar'
import type { KitDiscordNames } from '../discord/tokens'
import { DiscordToken, Spoiler, Subtext, blockContent, inlineContent } from './discord'
import { AS_READ, TYPED_BY_KIT, typedMarkdown, type TypingOptions } from './typing'
import { writeMarkdown, type KitEditorDialect, type KitEditorProfile } from './writer'

export interface EngineOptions {
  /** The element the editable text is placed in. */
  element: HTMLElement
  dialect: KitEditorDialect
  profile: KitEditorProfile
  /** The Markdown it starts with. */
  content: string
  /** The app's own pieces. */
  extensions: readonly AnyExtension[]
  /** The kit's own pieces the component adds: the Discord dialect's suggestions. */
  additions?: readonly AnyExtension[]
  /** The words an app puts an address in the place of, as they stand. */
  addresses: () => readonly string[]
  /** The names Discord's tokens show by, as they stand. */
  names: () => KitDiscordNames
  /** Shown while it is empty. */
  placeholder: string
  /** The editable element's own attributes: its role, name and description. */
  attributes: () => Record<string, string>
  onUpdate: () => void
  onTransaction: () => void
  onFocus: () => void
  onBlur: () => void
}

export interface Engine {
  editor: Editor
  /** Replaces the text with `markdown`, without reporting it as an edit. */
  read: (markdown: string) => void
  /** The text as the dialect's Markdown. */
  write: () => string
  /** Draws each token again, by the names as they now stand. */
  redrawTokens: () => void
  destroy: () => void
}

/** A document of one paragraph, for a title, or of lines, for plain text. */
function oneBlock(content: string): AnyExtension {
  return Node.create({ name: 'doc', topNode: true, content })
}

/**
 * Markdown the editor can't show, such as an image, a table or HTML, kept as its source: shown
 * as it is written, and written back unchanged.
 */
function source(name: string, inline: boolean, token: string): AnyExtension {
  return Node.create({
    name,
    group: inline ? 'inline' : 'block',
    inline,
    atom: true,
    selectable: true,
    // An app's own piece for the same Markdown (a table, say) is tried first.
    priority: 50,
    addAttributes: () => ({
      raw: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-markdown'),
        renderHTML: (attributes: Record<string, unknown>) => ({
          'data-markdown': String(attributes.raw),
        }),
      },
    }),
    parseHTML: () => [{ tag: `${inline ? 'span' : 'div'}[data-markdown]` }],
    renderHTML: ({ node, HTMLAttributes }) => [
      inline ? 'span' : 'pre',
      { ...HTMLAttributes, class: 'kit-markdown-editor__source' },
      String(node.attrs.raw),
    ],
    markdownTokenName: token,
    parseMarkdown: (found, helpers) =>
      helpers.createNode(name, { raw: (found.raw ?? '').replace(/\n+$/, '') }),
  })
}

const InlineSource = source('markdownSource', true, 'image')
const BlockSource = source('markdownBlockSource', false, 'table')

/** A task's box at the start of an item's words, as GFM reads one: some words must follow it. */
const TASK_BOX = /^\[[ xX]\][ \t]+(?=\S)/

/**
 * A task list's box, `[ ]` or `[x]`, which the editor has no box for, is kept as its source at
 * the start of its item's words: shown as it is written, and written back unchanged, so the item
 * stays a task to a reader that draws one.
 *
 * marked reads the box as a `checkbox` token. In a bulleted list it stands ahead of the item's
 * words, where the list item's own reading took it for a line of nothing: the box was lost, and
 * the words became a second paragraph. TipTap reads a numbered list itself, with the box left in
 * the words, which were then written with it escaped. This runs before either list's own
 * reading, and leaves each box as the first of its item's words, a token that TaskBox reads.
 */
const TaskItems = Extension.create({
  name: 'kitTaskItems',
  priority: 101,
  markdownTokenName: 'list',
  parseMarkdown: (list) => {
    for (const item of list.items ?? []) {
      const [first, ...rest] = item.tokens ?? []
      const words = rest[0]
      if (first?.type === 'checkbox') {
        if (words?.tokens && (words.type === 'text' || words.type === 'paragraph')) {
          words.tokens = [first, ...words.tokens]
          item.tokens = rest
        } else {
          item.tokens = [{ type: 'text', raw: first.raw, text: '', tokens: [first] }, ...rest]
        }
      } else if (item.task === undefined && first?.type === 'paragraph') {
        // An item of TipTap's own numbered list, which never marks a task.
        const inline = first.tokens ?? []
        const lead = inline[0]
        const box = TASK_BOX.exec(String(first.raw))?.[0]
        if (box && lead?.type === 'text' && String(lead.raw).startsWith(box)) {
          const after = String(lead.raw).slice(box.length)
          const kept = after
            ? [{ ...lead, raw: after, text: String(lead.text).slice(box.length) }]
            : []
          first.tokens = [{ type: 'checkbox', raw: box }, ...kept, ...inline.slice(1)]
        }
      }
    }
    // Nothing made here, so the list's own reading takes the list next.
    return []
  },
})

/** A task's box, wherever marked leaves it among an item's words: written as it was. */
const TaskBox = Extension.create({
  name: 'kitTaskBox',
  markdownTokenName: 'checkbox',
  parseMarkdown: (token, helpers) => {
    const raw = token.raw ?? ''
    const box = helpers.createNode('markdownSource', { raw: raw.trim() })
    return /\s$/.test(raw) ? [box, helpers.createTextNode(' ')] : box
  },
})

/** In Discord every line is its own, so Shift+Enter, Discord's own new line, starts one too. */
const ShiftEnter = Extension.create({
  name: 'kitShiftEnter',
  addKeyboardShortcuts() {
    return {
      'Shift-Enter': () =>
        this.editor.isActive('codeBlock')
          ? this.editor.commands.insertContent('\n')
          : this.editor.commands.first(({ commands }) => [
              () => commands.splitListItem('listItem'),
              () => commands.splitBlock(),
            ]),
    }
  },
})

// Discord's own marks among pasted HTML's words: `**` bold, `__` underline and `||` a spoiler.
// TipTap's bold reads `__` as bold too, as CommonMark does, so in the Discord dialect its own
// rule is off and these stand in.
const BOLD_PASTED = /(?:^|\s)(\*\*(?!\s+\*\*)([^*]+)\*\*(?!\s+\*\*))/g
const UNDERLINE_PASTED = /(?:^|\s)(__(?!\s+__)([^_]+)__(?!\s+__))/g
const SPOILER_PASTED = /(?:^|\s)(\|\|(?!\s+\|\|)([^|]+)\|\|(?!\s+\|\|))/g

/** Each rule with the mark it makes: bold, underline and spoiler, as the editor has them. */
function marksOf(editor: Editor, rules: readonly RegExp[]): [RegExp, MarkType][] {
  const { marks } = editor.schema
  return ['bold', 'underline', 'spoiler'].flatMap((name, at): [RegExp, MarkType][] => {
    const type = marks[name]
    const rule = rules[at]
    return type && rule ? [[rule, type]] : []
  })
}

const DiscordMarks = Extension.create({
  name: 'kitDiscordMarks',
  addPasteRules() {
    return marksOf(this.editor, [BOLD_PASTED, UNDERLINE_PASTED, SPOILER_PASTED]).map(
      ([find, type]) => markPasteRule({ find, type }),
    )
  },
})

/** What a quote and a link keep that the editor doesn't show: how each was written. */
const WrittenForm = Extension.create({
  name: 'kitWrittenForm',
  addGlobalAttributes: () => [
    { types: ['blockquote'], attributes: { toEnd: { default: false, rendered: false } } },
    {
      types: ['link'],
      attributes: {
        form: {
          default: null,
          // Kept in a copy, so one pasted back is written as it was.
          parseHTML: (element) => element.getAttribute('data-form'),
          renderHTML: ({ form }) => (form ? { 'data-form': String(form) } : {}),
        },
      },
    },
  ],
})

/**
 * Only an address typed whole, from its scheme, becomes a link as it is typed. TipTap waits for a
 * space after it, so in Discord, where one left as words is written escaped, typing.ts makes it
 * instead. With no `autolink`, what is typed after a link stands outside it.
 */
const LINK = (dialect: KitEditorDialect): Partial<StarterKitOptions['link'] & object> => ({
  openOnClick: false,
  autolink: dialect === 'commonmark',
  linkOnPaste: true,
  defaultProtocol: 'https',
  shouldAutoLink: (url: string) => /^https?:\/\//i.test(url),
})

/**
 * Headings at the levels a dialect has, drawn as headings but not made the page's own: a draft's
 * heading in a text box is no heading of the page around it, and a screen reader's list of the
 * page's headings leaves it out. The toolbar says which level the line at the cursor is.
 */
const HEADINGS = (levels: (1 | 2 | 3 | 4 | 5 | 6)[]): StarterKitOptions['heading'] => ({
  levels,
  HTMLAttributes: { role: 'presentation' },
})

/** The StarterKit pieces whose option takes the piece's own name. */
const STARTER_KIT_PARTS = new Set([
  'blockquote',
  'bold',
  'bulletList',
  'code',
  'codeBlock',
  'hardBreak',
  'heading',
  'horizontalRule',
  'italic',
  'link',
  'listItem',
  'orderedList',
  'paragraph',
  'strike',
  'underline',
])

/**
 * TipTap's numbered list has a paste handler of its own, which takes a pasted numbered list
 * ahead of the dialect and keeps each item's words as they are written, marks and task boxes as
 * words, which the writer then escapes. The kit's numbered list leaves it out, so the dialect
 * reads a numbered list as it reads any other text.
 */
function leavingPaste(list: Node): Node {
  return list.extend({
    addProseMirrorPlugins() {
      return (this.parent?.() ?? []).filter((plugin) => !plugin.props.handlePaste)
    },
  })
}

/** The StarterKit pieces each profile leaves out; an app's piece of the same name replaces one. */
function starterKit(
  dialect: KitEditorDialect,
  profile: KitEditorProfile,
  replaced: ReadonlySet<string>,
): AnyExtension {
  const blocks: Partial<StarterKitOptions> = {
    document: false,
    blockquote: false,
    bulletList: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    hardBreak: false,
    link: false,
    gapcursor: false,
    trailingNode: false,
  }
  const marks: Partial<StarterKitOptions> = {
    bold: false,
    italic: false,
    strike: false,
    code: false,
    underline: false,
  }
  const link = LINK(dialect)
  const options: Partial<StarterKitOptions> =
    profile === 'plain'
      ? { ...blocks, ...marks }
      : profile === 'inline'
        ? { ...blocks, underline: dialect === 'discord' ? {} : false }
        : dialect === 'discord'
          ? { heading: HEADINGS([1, 2, 3]), horizontalRule: false, hardBreak: false, link }
          : { heading: HEADINGS([1, 2, 3, 4, 5, 6]), underline: false, link }
  for (const name of replaced) {
    if (STARTER_KIT_PARTS.has(name)) {
      ;(options as Record<string, unknown>)[name] = false
    }
  }
  return StarterKit.configure(options).extend({
    addExtensions() {
      return (this.parent?.() ?? []).map((part) => {
        if (part.name === 'orderedList' && part instanceof Node) {
          return leavingPaste(part)
        }
        // Both dialects read code in bold or in a link; TipTap's own lets no other mark on it.
        return part.name === 'code' && part instanceof Mark ? part.extend({ excludes: '' }) : part
      })
    },
  })
}

/**
 * How far a pasted slice opens at one end, against the place it lands: through the line at that
 * end, whose words join the line pasted into, and through each wrapper above that line only
 * where the place stands in the same (an item in a list). A wrapper the place lacks, such as a
 * quote round a list, closes that end, so the wrapper arrives whole; left open, ProseMirror
 * takes it for the place's own and drops it.
 */
function openDepth(content: Fragment, $at: ResolvedPos, end: 'firstChild' | 'lastChild'): number {
  const spine: ProseMirrorNode[] = []
  for (let node = content[end]; node; node = node.isTextblock ? null : node[end]) {
    spine.push(node)
  }
  if (!spine.at(-1)?.isTextblock || !$at.parent.isTextblock) {
    return 0
  }
  const wrappers = spine.length - 1
  for (let up = 1; up <= wrappers; up++) {
    if ($at.depth - up < 1 || spine[wrappers - up]?.type !== $at.node($at.depth - up).type) {
      return 0
    }
  }
  return spine.length
}

/**
 * Puts text the dialect has read where it was pasted, as ProseMirror would, but marked as read
 * and as no paste event: TipTap's paste rules read each paste event's text again as Markdown of their own,
 * and take a code span's backticks, or marks the text escaped, for marks. It is the last piece a
 * paste reaches, so an app's own pieces, and a link pasted over words, still take theirs first.
 *
 * @param taken - What the dialect read from the text being pasted, or null where it read none.
 */
function PastedText(taken: () => Fragment | null): AnyExtension {
  return Extension.create({
    name: 'kitPastedText',
    // TipTap reads a priority of 0 as its default, 100.
    priority: 1,
    addProseMirrorPlugins: () => [
      new Plugin({
        props: {
          handlePaste: (view, _event, slice) => {
            const read = taken()
            if (!read?.eq(slice.content)) {
              return false
            }
            const { $from, $to } = view.state.selection
            const placed = new Slice(
              read,
              openDepth(read, $from, 'firstChild'),
              openDepth(read, $to, 'lastChild'),
            )
            const whole =
              placed.openStart || placed.openEnd || read.childCount > 1 ? null : read.firstChild
            const tr = whole
              ? view.state.tr.replaceSelectionWith(whole, false)
              : view.state.tr.replaceSelection(placed)
            view.dispatch(tr.scrollIntoView().setMeta('paste', true).setMeta(AS_READ, true))
            return true
          },
        },
      }),
    ],
  })
}

function extensionsFor(
  options: EngineOptions,
  views: Set<() => void>,
  typing: Pick<TypingOptions, 'read' | 'links'>,
): Extensions {
  const { dialect, profile } = options
  const app = flattenExtensions([...options.extensions])
  const replaced = new Set(app.map((extension) => extension.name))
  const list: AnyExtension[] = [
    starterKit(dialect, profile, replaced),
    Placeholder.configure({ placeholder: options.placeholder }),
  ]
  if (profile !== 'full') {
    // A title's one paragraph takes no new one, and it has no line breaks to take.
    list.push(oneBlock(profile === 'inline' ? 'paragraph' : 'paragraph+'))
  }
  if (dialect === 'discord') {
    if (profile !== 'plain') {
      list.push(Spoiler, DiscordMarks)
    }
    if (profile === 'full') {
      list.push(Subtext, DiscordToken.configure({ names: options.names, views }), ShiftEnter)
    }
  } else if (profile === 'full') {
    list.push(InlineSource, BlockSource, TaskItems, TaskBox)
  }
  list.push(WrittenForm, ...typedMarkdown({ dialect, replaced, ...typing }))
  // TipTap's Markdown reads the CommonMark dialect, and reads an app's own Markdown in it.
  if (dialect === 'commonmark' && profile !== 'plain') {
    const parser = new Marked({ gfm: true, breaks: false })
    list.push(Markdown.configure({ marked: parser as unknown as typeof marked }))
  }
  return [...list, ...(options.additions ?? []), ...options.extensions]
}

/** The text of every textblock in a document, joined into one line's content. */
function flatten(doc: JSONContent): JSONContent[] {
  const lines: JSONContent[][] = []
  const visit = (node: JSONContent): void => {
    if (node.content?.some((child) => child.type === 'text' || child.type === 'hardBreak')) {
      lines.push(node.content.filter((child) => child.type !== 'hardBreak'))
    } else {
      node.content?.forEach(visit)
    }
  }
  visit(doc)
  return lines.flatMap((line, i) => (i ? [{ type: 'text', text: ' ' }, ...line] : line))
}

/** A paragraph of `content`, which an empty one leaves out. */
function paragraph(content: JSONContent[]): JSONContent {
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
}

function plainLines(text: string): JSONContent {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  return {
    type: 'doc',
    content: lines.map((line) => paragraph(line ? [{ type: 'text', text: line }] : [])),
  }
}

export function createEngine(options: EngineOptions): Engine {
  const views = new Set<() => void>()
  const { dialect, profile } = options
  const app = new Set(flattenExtensions([...options.extensions]).map((extension) => extension.name))
  /** TipTap's Markdown, which the CommonMark dialect reads and an app's own pieces write by. */
  const markdown = (): NonNullable<Editor['markdown']> => {
    if (!editor.markdown) {
      throw new Error('The CommonMark dialect has no Markdown reader.')
    }
    return editor.markdown
  }

  const links = (): LinkRules => linkRulesFor(options.addresses())

  /** Markdown as the editor's document. */
  const parse = (text: string): JSONContent => {
    if (profile === 'plain') {
      return plainLines(text)
    }
    if (profile === 'inline') {
      const content =
        dialect === 'discord'
          ? inlineContent(parseInline(text.replace(/\s*\n\s*/g, ' '), true, links()))
          : flatten(markdown().parse(text))
      return { type: 'doc', content: [paragraph(content)] }
    }
    const content =
      dialect === 'discord'
        ? blockContent(parseDiscord(text, links()))
        : (markdown().parse(text).content ?? [])
    return { type: 'doc', content: content.length ? content : [paragraph([])] }
  }

  const write = (doc: JSONContent): string =>
    writeMarkdown(doc, {
      dialect,
      profile,
      links: links(),
      delegated: app,
      fallback: (node, parent, index) => markdown().renderNodeToMarkdown(node, parent, index),
    })

  /** What the dialect read from the text being pasted, until PastedText takes it. */
  let pasted: Fragment | null = null
  const taken = (): Fragment | null => {
    const was = pasted
    pasted = null
    return was
  }
  /** Part of a line, as the dialect reads it. TipTap reads an image alone as a block of its own. */
  const readPart = (source: string): JSONContent[] => {
    const line = parse(source).content?.[0]
    return (line?.type === 'paragraph' ? line.content : line && [line]) ?? []
  }
  const extensions = [
    ...extensionsFor(options, views, { read: readPart, links }),
    PastedText(taken),
  ]
  const pieces = flattenExtensions(extensions).map((extension) => extension.name)
  // Every piece's own typing rules, but for the marks typing.ts takes unless the app's stand in;
  // and its own pasting rules, but in Discord for bold's, whose `__` is underline.
  const typing = pieces.filter((name) => app.has(name) || !TYPED_BY_KIT.includes(name))
  const pasting = dialect === 'discord' ? pieces.filter((name) => name !== 'bold') : true
  // Made after the reading and writing it calls on, which only run once it stands.
  const editor = new Editor({
    element: options.element,
    extensions,
    enableInputRules: typing,
    enablePasteRules: pasting,
    // TipTap would add a <style> of its base rules, which a content security policy refuses
    // without a nonce; the kit's stylesheet carries them instead.
    injectCSS: false,
    editorProps: {
      attributes: () => ({ class: 'kit-markdown-editor__text', ...options.attributes() }),
      clipboardTextParser: (text, _context, plain, view) => {
        const doc = plain ? plainLines(text) : parse(text)
        const content = view.state.schema.nodeFromJSON(doc).content
        pasted = plain ? null : content
        return Slice.maxOpen(content)
      },
      clipboardTextSerializer: (slice) =>
        write({ type: 'doc', content: slice.content.toJSON() as JSONContent[] }),
    },
    onUpdate: () => options.onUpdate(),
    onTransaction: () => options.onTransaction(),
    onFocus: () => options.onFocus(),
    onBlur: () => options.onBlur(),
  })
  const created = editor
  const read = (markdown: string): void => {
    const content = parse(markdown)
    created.chain().setMeta(AS_READ, true).setContent(content, { emitUpdate: false }).run()
  }
  read(options.content)
  return {
    editor: created,
    read,
    write: () => write(created.getJSON()),
    redrawTokens: () => {
      views.forEach((draw) => draw())
    },
    destroy: () => {
      created.destroy()
    },
  }
}
