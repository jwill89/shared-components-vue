// Markdown as it is typed: each piece takes its form once its last sign closes it, since what
// stays words is written escaped, and reads as words. A link or a token is read by the dialect's
// own reader, there and in the words of pasted HTML, so it means what it does where it is read.
// The marks' rules stand in for TipTap's, which take a mark only after a space, so none in
// brackets or hard inside another.
import {
  Extension,
  InputRule,
  PasteRule,
  combineTransactionSteps,
  getChangedRanges,
  markInputRule,
  wrappingInputRule,
  type AnyExtension,
  type InputRuleMatch,
  type JSONContent,
  type Range,
} from '@tiptap/core'
import { isHistoryTransaction } from '@tiptap/pm/history'
import { Mark, type MarkType, type Node } from '@tiptap/pm/model'
import { Plugin, type EditorState, type Transaction } from '@tiptap/pm/state'
import { AddMarkStep, ReplaceStep } from '@tiptap/pm/transform'
import { bareAddress, type LinkRules } from '../discord/grammar'
import type { KitEditorDialect } from './writer'

export interface TypingOptions {
  dialect: KitEditorDialect
  /** The pieces of the kit's an app has put its own in place of, which keep their own rules. */
  replaced: ReadonlySet<string>
  /** Part of a line as the dialect reads it. */
  read: (source: string) => JSONContent[]
  /** How links are read, as it stands. */
  links: () => LinkRules
}

/** Text put in as the dialect read it, whose addresses left as words stay words. */
export const AS_READ = 'preventAutolink'

// A mark's delimiters round its words, the last just typed. One of `*`, `_` or `__` opens nothing
// inside a word, where 2*3*4 and snake_case are words; a single one also opens hard inside a
// double one of its own (`***both***`), whose own rule takes it once it closes.
const STAR_PAIR = /(?<![*\\])\*\*(?!\s+\*\*|\*)((?:[^*]|\*(?!\*))+)\*\*$/
const UNDERSCORE_PAIR = /(?<![\p{L}\p{N}_\\])__(?!\s+__|_)((?:[^_]|_(?!_))+)__$/u
const STAR = /(?<=(?<![\p{L}\p{N}*\\])(?:\*\*)?)\*(?=\S)([^*]*[^\s*])\*$/u
const UNDERSCORE = /(?<=(?<![\p{L}\p{N}_\\])(?:__)?)_(?=\S)([^_]*[^\s_])_$/u
const TILDES = /(?<![~\\])~~(?!\s+~~|~)((?:[^~]|~(?!~))+)~~$/
const BARS = /(?<![|\\])\|\|(?!\s+\|\||\|)((?:[^|]|\|(?!\|))+)\|\|$/
const BACKTICK = /(?<!`)`([^`]+)`$/
const BACKTICKS = /(?<!`)``(?!`)((?:[^`]|`(?!`))+)``$/

const TYPED_MARKS: Readonly<Record<KitEditorDialect, readonly [RegExp, string][]>> = {
  commonmark: [
    [STAR_PAIR, 'bold'],
    [UNDERSCORE_PAIR, 'bold'],
    [STAR, 'italic'],
    [UNDERSCORE, 'italic'],
    [TILDES, 'strike'],
    [BACKTICK, 'code'],
    [BACKTICKS, 'code'],
  ],
  discord: [
    [STAR_PAIR, 'bold'],
    [UNDERSCORE_PAIR, 'underline'],
    [STAR, 'italic'],
    [UNDERSCORE, 'italic'],
    [TILDES, 'strike'],
    [BARS, 'spoiler'],
    [BACKTICK, 'code'],
    [BACKTICKS, 'code'],
  ],
}

/** The marks typed by the kit's rules, whose own by TipTap are off. */
export const TYPED_BY_KIT: readonly string[] = ['bold', 'italic', 'strike', 'code']

const CODE_OPEN = /(?<![\p{L}\p{N}`])(?:``(?!`)|`(?![\s`]))[^`]*$/u
/** A token or an address in angle brackets not yet closed. */
const ANGLE_OPEN = /<(?:[@#:/]|[a-z][a-z\d+.-]*:)/i

/** Whether `at` in `line` is in an address, or in what ANGLE_OPEN finds, whose signs are its own. */
function inWhole(line: string, at: number, links: LinkRules): boolean {
  const from = line.slice(0, at).search(/\S*$/)
  const last = line.slice(from, at)
  return (
    ANGLE_OPEN.test(last) ||
    [...last.matchAll(links.start)].some(({ index }) => {
      const address = bareAddress(line.slice(from + index), links)
      return !address || from + index + address.length > at
    })
  )
}

/** Whether a backtick ahead of `at` opens code no other has closed, whose words are as typed. */
function inCode(line: string, at: number, links: LinkRules): boolean {
  const open = CODE_OPEN.exec(line.slice(0, at))
  return open !== null && !inWhole(line, open.index, links)
}

/** What stands for code, or for a piece in a line, whose signs are its own. */
const BLANK = '\ufffc'

/** A line's words as its signs are read, each place in it one character. */
function signsOf(line: Node): string {
  let signs = ''
  line.forEach((node) => {
    const code = node.marks.some((mark) => mark.type.spec.code)
    const words = node.type.name === 'hardBreak' ? '\n' : node.text
    signs += code || !words ? BLANK.repeat(node.nodeSize) : words
  })
  return signs
}

/** Where a mark closes at the end of `line`. */
function closedMark(rule: RegExp, line: string, links: LinkRules): InputRuleMatch | null {
  const found = rule.exec(line)
  return found?.[1] && !inCode(line, found.index, links) && !inWhole(line, found.index, links)
    ? { index: found.index, text: found[0], replaceWith: found[1] }
    : null
}

/**
 * What stands whole between its brackets: an address or a token (`<https://x.y>`, `<@1>`), or
 * words with their address (`[words](https://x.y)`), after a `!` an image. An address in angle
 * brackets inside a link's own is the link's.
 */
const BRACKETED = /(?<!\]\()<[^<>]+>|!?\[[^[\]]+\]\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/
const CLOSED = new RegExp(`(?:${BRACKETED.source})$`)

/** The link that holds the whole of what was read; none where any of it stands outside one. */
function linkRound(
  read: readonly JSONContent[],
): NonNullable<JSONContent['marks']>[number] | undefined {
  const links = read.map((node) => node.marks?.find((mark) => mark.type === 'link'))
  return links.every(Boolean) ? links[0] : undefined
}

/**
 * Puts the link or the piece the dialect reads in `source` in its place, the marks round it kept
 * and the words of a link with their own; false where it reads as words.
 */
function putIn(
  { doc, schema, tr }: EditorState,
  { from, to }: Range,
  source: string,
  read: TypingOptions['read'],
): boolean {
  const nodes = read(source)
  // What is typed next carries the marks the closing sign had, never those of the words it closes.
  const outside = doc.resolve(to).marks()
  const link = linkRound(nodes)
  const [only] = nodes
  if (link && schema.marks.link) {
    const end = from + (source.startsWith('<') ? source.length - 1 : source.indexOf(']('))
    tr.delete(end, to).delete(from, from + 1)
    tr.addMark(from, end - 1, schema.marks.link.create(link.attrs))
    tr.setStoredMarks(schema.marks.link.removeFromSet(outside)).setMeta(AS_READ, true)
    return true
  }
  if (nodes.length === 1 && only && (only.type === 'discordToken' || source.startsWith('!'))) {
    const piece = schema.nodeFromJSON(only)
    if (piece.isInline) {
      tr.replaceWith(from, to, piece.mark(outside))
      return true
    }
  }
  return false
}

/** Part of a line whose addresses are one kind of link: bare, or in angle brackets. */
interface Run {
  from: number
  text: string
  form: 'bare' | 'angle'
  /** Where in it the marks change, so that a mark's signs are written there. */
  changes: number[]
}

/** The bare address `run` has at `index`, as Discord reads it among the signs its marks take. */
function addressIn(run: Run, index: number, links: LinkRules): string {
  const words = run.text.slice(index)
  let signed = ''
  let taken = 0
  const signs = run.changes.flatMap((change) => {
    const at = change - index
    if (at <= 0) {
      return []
    }
    signed += words.slice(taken, at)
    taken = at
    signed += '*'
    return [signed.length]
  })
  const { length } = bareAddress(signed + words.slice(taken), links)
  return words.slice(0, length - signs.filter((sign) => sign <= length).length)
}

/**
 * The address `line` ends with, less the signs that close a mark round it, or are the first of
 * the two that do, so the mark's own rule finds them outside the link.
 */
function withoutClosing(line: string, address: string, links: LinkRules): string {
  const closes = TYPED_MARKS.discord.some(
    ([rule]) => closedMark(rule, line, links) ?? closedMark(rule, line + line.slice(-1), links),
  )
  return closes ? withoutClosing(line.slice(0, -1), address.slice(0, -1), links) : address
}

/**
 * Makes a link of each address in the words `range` touches, as Discord reads one. A link on its
 * own address follows it as it is changed; one on words is left alone.
 */
function linkAddresses(tr: Transaction, range: Range, link: MarkType, links: LinkRules): void {
  tr.doc.nodesBetween(range.from, range.to, (block, pos) => {
    if (!block.isTextblock || block.type.spec.code) {
      return !block.isTextblock
    }
    const start = pos + 1
    const line = signsOf(block)
    const before = line.slice(0, Math.max(range.from - start, 0))
    const after = line.slice(Math.max(range.to - start, 0))
    const from = before.search(/\S*$/)
    const to = line.length - after.length + after.search(/\s|$/)
    const runs: Run[] = []
    let joins = false
    let marks: readonly Mark[] = []
    block.nodesBetween(from, to, (node, at) => {
      const made = link.isInSet(node.marks)?.attrs
      // One pasted in, or put in by the Link tool, says nothing of how it is written.
      const form: unknown = made?.form ?? (!made || made.href === node.text ? 'bare' : null)
      const code = node.marks.some((mark) => mark.type.spec.code)
      if (code && made?.href === node.text) {
        tr.removeMark(start + at, start + at + node.nodeSize, link)
      }
      if (!node.isText || code || (form !== 'bare' && form !== 'angle')) {
        joins = false
        return
      }
      const text = line.slice(Math.max(from, at), Math.min(to, at + node.nodeSize))
      const last = runs.at(-1)
      const own = link.removeFromSet(node.marks)
      if (joins && last?.form === form) {
        if (!Mark.sameSet(marks, own)) {
          last.changes.push(last.text.length)
        }
        last.text += text
      } else {
        runs.push({ from: Math.max(from, at), text, form, changes: [] })
      }
      joins = true
      marks = own
    })
    for (const run of runs) {
      const end = run.from + run.text.length
      let done = run.from
      for (const { index } of run.text.matchAll(links.start)) {
        const at = run.from + index
        const words = line.slice(at, end)
        // One closed in angle brackets waits for the rule that reads it whole.
        const waits = line.charAt(at - 1) === '<' && /^[^\s<>]+>/.exec(words)?.[0]
        const whole =
          run.form === 'angle' ? words.slice(0, words.search(/\s|$/)) : addressIn(run, index, links)
        const address = inCode(line, at, links) ? '' : whole
        if (at < done || !(waits || address)) {
          continue
        }
        tr.removeMark(start + done, start + at, link)
        done = at + (waits || address).length
        if (!waits) {
          const href = withoutClosing(line.slice(0, done), address, links)
          done = at + href.length
          tr.addMark(start + at, start + done, link.create({ href, form: run.form }))
        }
      }
      tr.removeMark(start + done, start + end, link)
    }
    return false
  })
}

/** Whether a change to the words, or one that makes some code, is made by hand rather than read. */
function byHand(tr: Transaction): boolean {
  return (
    !tr.getMeta(AS_READ) &&
    !isHistoryTransaction(tr) &&
    tr.steps.some(
      (step) =>
        step instanceof ReplaceStep || (step instanceof AddMarkStep && step.mark.type.spec.code),
    )
  )
}

/** Discord's bare addresses, each a link as it is typed. A word still being composed waits. */
const bareAddresses = (links: () => LinkRules) =>
  Extension.create({
    name: 'kitBareAddresses',
    addProseMirrorPlugins() {
      const { editor } = this
      const { link } = editor.schema.marks
      if (!link) {
        return []
      }
      return [
        new Plugin({
          appendTransaction: (transactions, old, { tr }) => {
            if (editor.view.composing || !transactions.some(byHand)) {
              return null
            }
            const changes = getChangedRanges(combineTransactionSteps(old.doc, [...transactions]))
            changes.forEach(({ newRange }) => {
              linkAddresses(tr, newRange, link, links())
            })
            return tr.steps.length ? tr : null
          },
          props: {
            handleDOMEvents: {
              compositionend: (composed) => {
                setTimeout(() => {
                  if (!composed.isDestroyed) {
                    const { tr, selection } = composed.state
                    linkAddresses(tr, selection, link, links())
                    if (tr.steps.length) {
                      composed.dispatch(tr)
                    }
                  }
                })
                return false
              },
            },
          },
        }),
      ]
    },
  })

/**
 * A mark made as its closing sign is typed. What is typed next carries the marks that sign had:
 * TipTap ends only the mark just closed, and the words after `***both***` would go on in italic.
 */
function typedMark(rule: RegExp, type: MarkType, links: () => LinkRules): InputRule {
  const made = markInputRule({ find: rule, type })
  return new InputRule({
    find: rule,
    handler: (props) => {
      const { doc, tr } = props.state
      const { from, to } = props.range
      const { parent, parentOffset } = doc.resolve(from)
      const line = signsOf(parent).slice(0, parentOffset + to - from)
      if (
        closedMark(rule, line + props.match[0].slice(to - from), links())?.index !== parentOffset
      ) {
        return null
      }
      const outside = doc.resolve(to).marks()
      const result = made.handler(props)
      tr.setStoredMarks(outside)
      return result
    },
  })
}

/**
 * Italic closed hard after code (`*see \`this\`*`), where TipTap runs no typing rule. The marks of
 * two signs need none of this: the second comes after the first.
 */
function italicRoundCode(
  dialect: KitEditorDialect,
  italic: MarkType,
  links: () => LinkRules,
): Plugin {
  const rules = TYPED_MARKS[dialect].filter(([, name]) => name === italic.name)
  const coded = (marks: readonly Mark[] = []): boolean => marks.some((mark) => mark.type.spec.code)
  return new Plugin({
    props: {
      handleTextInput: ({ state, dispatch }, from, to, text) => {
        const $from = state.doc.resolve(from)
        const outside = state.storedMarks ?? $from.marks()
        if (from !== to || !coded($from.nodeBefore?.marks) || coded(outside)) {
          return false
        }
        const line = signsOf($from.parent).slice(0, $from.parentOffset) + text
        const found = rules.map(([rule]) => closedMark(rule, line, links())).find(Boolean)
        if (!found) {
          return false
        }
        const at = $from.start() + found.index
        const { tr } = state
        dispatch(
          tr
            .addMark(at + 1, from, italic.create())
            .delete(at, at + 1)
            .setStoredMarks(outside),
        )
        return true
      },
    },
  })
}

/** The dialect's Markdown as it is typed, for the pieces the editor has. */
export function typedMarkdown({ dialect, replaced, read, links }: TypingOptions): AnyExtension[] {
  const Typed = Extension.create({
    name: 'kitTypedMarkdown',
    addInputRules() {
      const { marks, nodes } = this.editor.schema
      const rules = TYPED_MARKS[dialect].flatMap(([rule, name]) => {
        const type = marks[name]
        return type && !replaced.has(name) ? [typedMark(rule, type, links)] : []
      })
      if (marks.link) {
        rules.push(
          new InputRule({
            find: CLOSED,
            handler: ({ state, range, match }) => {
              const { parent, parentOffset } = state.doc.resolve(range.from)
              const line = signsOf(parent)
              const own =
                line.charAt(parentOffset) === BLANK ||
                inCode(line, parentOffset, links()) ||
                (dialect === 'discord' && inWhole(line, parentOffset, links()))
              return !own && putIn(state, range, match[0], read) ? undefined : null
            },
          }),
        )
      }
      if (dialect === 'discord' && nodes.blockquote) {
        const toEnd = wrappingInputRule({
          find: /^>>> $/,
          type: nodes.blockquote,
          getAttributes: { toEnd: true },
          joinPredicate: () => false,
        })
        rules.push(
          new InputRule({
            find: toEnd.find,
            // Discord reads one only outside a quote or a list.
            handler: (props) =>
              props.state.doc.resolve(props.range.from).depth === 1 ? toEnd.handler(props) : null,
          }),
        )
      }
      return rules
    },
    addProseMirrorPlugins() {
      const { italic } = this.editor.schema.marks
      return italic && !replaced.has('italic') ? [italicRoundCode(dialect, italic, links)] : []
    },
    addPasteRules() {
      if (!this.editor.schema.marks.link) {
        return []
      }
      return [
        new PasteRule({
          // Text pasted alone is read by the dialect instead.
          find: (line, event) =>
            event?.clipboardData?.getData('text/html')
              ? [...line.matchAll(new RegExp(BRACKETED, 'g'))].map((found) => ({
                  index: found.index,
                  text: found[0],
                }))
              : [],
          handler: ({ state, range, match }) => {
            // TipTap reads a line whole, then each run of its words again, where it is put in.
            const waiting = state.doc.textBetween(range.from, range.to) === match[0]
            const { code } = state.schema.marks
            if (waiting && !(code && state.doc.rangeHasMark(range.from, range.to, code))) {
              putIn(state, range, match[0], read)
            }
          },
        }),
      ]
    },
  })
  return dialect === 'discord' ? [Typed, bareAddresses(links)] : [Typed]
}
