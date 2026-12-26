// Discord's Markdown, read as Discord reads it: not CommonMark, but a grammar of lines. Each line
// stands alone, and a blank one is a blank line on screen; a heading, a line of subtext, a quote
// or a list item is a line that starts with its mark; `>>> ` quotes everything after it; and the
// marks inside a line are Discord's own, `__underline__` and `||spoilers||` among them. The specs
// hold it to Discord's own parser.
//
// KitDiscordPreview draws what this reads, and the editor's Discord dialect edits it, so the two
// agree on every message.
import { TOKEN, readToken, type DiscordToken } from './tokens'

export type DiscordMark = 'bold' | 'italic' | 'underline' | 'strike' | 'spoiler'

export type DiscordInline =
  | { type: 'text'; text: string }
  | { type: DiscordMark; children: DiscordInline[] }
  | { type: 'code'; text: string }
  | {
      type: 'link'
      href: string
      /**
       * How it was written: `[words](https://…)`, a bare address, or either with its address in
       * angle brackets, which Discord shows no preview of.
       */
      form: 'masked' | 'masked-angle' | 'bare' | 'angle'
      title?: string
      children: DiscordInline[]
    }
  | { type: 'token'; raw: string; token: DiscordToken }

export type DiscordBlock =
  /** One line; with nothing in it, a blank line. */
  | { type: 'line'; children: DiscordInline[] }
  | { type: 'heading'; level: 1 | 2 | 3; children: DiscordInline[] }
  | { type: 'subtext'; children: DiscordInline[] }
  /** Lines that each start `> `, or everything after a `>>> ` (`toEnd`). */
  | { type: 'quote'; toEnd: boolean; children: DiscordBlock[] }
  | { type: 'list'; ordered: boolean; start: number; items: DiscordBlock[][] }
  | { type: 'code'; language: string; text: string }

/** What a line holds where Discord reads marks but no lines: an embed's title, a field's name. */
export type DiscordLine = DiscordInline[]

// A word character, as `_` and `__` look for one on either side: neither opens or closes inside
// a word, so snake_case stays as written.
const WORD = /[\p{L}\p{N}_]/u

const ESCAPE = /^\\([^\p{L}\p{N}\s])/u
const CODE_FENCE_INLINE = /^```(?:[\w+\-.#]*\n)?([\s\S]+?)```/
const CODE = /^(`+)([\s\S]*?[^`])\1(?!`)/
const SPOILER = /^\|\|([^|][\s\S]*?)\|\|/
const BOLD = /^\*\*((?:\\[\s\S]|[^\\])+?)\*\*(?!\*)/
const UNDERLINE = /^__((?:\\[\s\S]|[^\\])+?)__(?![\p{L}\p{N}_])/u
// An underscore inside the words that runs on into a word doesn't close it.
const ITALIC_UNDERSCORE = /^_((?:__|\\[\s\S]|_(?=[\p{L}\p{N}])|[^\\_])+?)_(?![\p{L}\p{N}_])/u
const ITALIC_STAR = /^\*(?=[^\s*])((?:\*\*|\\[\s\S]|[^\\*])+?)\*(?!\*)/
const STRIKE = /^~~([\s\S]+?)~~/
// Words with none of a mark's signs in them, between a run of those signs at either end.
const STARS = /^(\*+)((?:\\[\s\S]|[^\\*])+)(\*+)/
const UNDERSCORES = /^(_+)((?:\\[\s\S]|[^\\_])+)(_+)(?![\p{L}\p{N}_])/u
// The next run of signs, where it can only open a mark.
const NEXT_OPENS = /^\s(?:[^*_]*\s)?([*_]+)(?=[\p{L}\p{N}])/u
// The signs an address leaves out where they end it, or follow a bracket nothing in it opened.
const ADDRESS_ENDS = '.,:;"\']_*~|'

/** How links are read, with the words that stand for an address beside `https://`. */
export interface LinkRules {
  /** What an address starts with: its scheme, or a word that stands for one. */
  start: RegExp
  /** All that may be an address, from its start to the next space or `<`. */
  address: RegExp
  /** One in angle brackets. */
  angle: RegExp
  /** Words with theirs. */
  masked: RegExp
  /** A link or a token where marks only are read: a run of text, so no mark reaches inside one. */
  whole: RegExp
  /** A run of text that can't start a mark, a link or a token. */
  plain: RegExp
}

function linkRules(words: readonly string[]): LinkRules {
  const literal = (text: string): string =>
    text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&').replace(/-/g, '\\x2d')
  const named = words.map((word) => `|${literal(word)}`).join('')
  const firsts = words.map((word) => literal(word.charAt(0))).join('')
  const start = `(?:https?:\\/\\/${named})`
  // All of an address, in signs that are `sign`: a scheme alone is none, where a word may be all.
  const whole = (sign: string): string => `((?:https?:\\/\\/${sign}${named})${sign}*)`
  // An address with a backslash in it is none to Discord.
  const angle = `<${whole('[^\\s<>\\\\]')}>`
  // An address holds brackets in pairs, one pair inside another at most.
  const pair = '\\((?:[^\\s()<\\\\]|\\([^\\s()<\\\\]*\\))*\\)'
  const masked = `\\[((?:\\\\[\\s\\S]|[^[\\]\\\\])+)\\]\\((?:${angle}|${whole(`(?:[^\\s()<\\\\]|${pair})`)})(?:\\s+"((?:\\\\"|[^"])*)")?\\)`
  return {
    start: new RegExp(start, 'g'),
    address: new RegExp(`^(${start})[^\\s<]*`),
    angle: new RegExp(`^${angle}`),
    masked: new RegExp(`^${masked}`),
    whole: new RegExp(`^(?:${angle}|${TOKEN.source.replace(/^\^/, '')}|${masked})`, 'u'),
    plain: new RegExp(`^[^\\\\<[\`|*_~@h${firsts}]+`),
  }
}

const RULES = new Map<string, LinkRules>()

/** The rules for text whose `words` an app puts an address in the place of, such as `$URL`. */
export function linkRulesFor(words: readonly string[]): LinkRules {
  const key = words.join('\n')
  const rules = RULES.get(key) ?? linkRules(words)
  RULES.set(key, rules)
  return rules
}

const WEB = linkRulesFor([])

/** Whether an address is one Discord takes; a word that stands for one is known only once filled. */
function taken(href: string): boolean {
  return !/^https?:/.test(href) || URL.canParse(href)
}

/**
 * The address `text` starts with, as Discord reads one with nothing round it: to the next space
 * or `<`, without the punctuation of the sentence it ends, though a bracket it opened is its own.
 * Empty where Discord makes no link.
 */
export function bareAddress(text: string, links: LinkRules = WEB): string {
  const found = links.address.exec(text)
  const start = group(found, 1)
  const rest = group(found, 0).slice(start.length)
  let open = 0
  let end = 0
  for (; end < rest.length; end++) {
    const sign = rest.charAt(end)
    const next = rest.charAt(end + 1)
    if (sign === '(') {
      open++
    } else if (sign === ')' && open) {
      open--
    } else if (sign === ')' ? next === ')' || ADDRESS_ENDS.includes(next) : sign + next === '](') {
      break
    }
  }
  // Back over what ends it: a sign of two (`~~`, `||`) is its own, and so is a `*` or `_` with no
  // punctuation before it.
  for (let at = end - 1; at >= 0 && ADDRESS_ENDS.includes(rest.charAt(at)); at--) {
    const sign = rest.charAt(at)
    if ((sign === '~' || sign === '|') && rest.charAt(at - 1) === sign) {
      break
    }
    if (sign !== '*' && sign !== '_') {
      end = at
    }
  }
  const address = start + rest.slice(0, end)
  return !address.includes('\\') && taken(address) ? address : ''
}

/**
 * How many more signs open the mark `rest` starts with than close it, below zero where more close
 * it, and `rest` up to the last that closes it. As Discord pairs them, the ones too many are words
 * outside the mark (`*words**`). None are where a sign later on the line may pair with them.
 */
function signsOver(
  rest: string,
  afterWord: boolean,
  links: LinkRules,
): { over: number; mark: string } {
  const found = STARS.exec(rest) ?? (afterWord ? null : UNDERSCORES.exec(rest))
  const over = group(found, 1).length - group(found, 3).length
  const words = group(found, 2)
  // Signs hard after an address are the address's.
  const inAddress = words.slice(words.search(/\S*$/)).search(links.start) !== -1
  if (!found || !over || inAddress || /^\s/.test(words)) {
    return { over: 0, mark: rest }
  }
  const after = rest.slice(found[0].length)
  // Discord pairs no two runs of three signs between them where either could open or close.
  const apart = over < 0 && group(NEXT_OPENS.exec(after), 1).length - over === 3
  return apart || !after.includes(rest.charAt(0))
    ? { over, mark: rest.slice(0, found[0].length + over) }
    : { over: 0, mark: rest }
}

/** Whether a masked link's words hold an address of their own, which Discord leaves as written. */
function holdsAddress(words: string, links: LinkRules): boolean {
  const shown = words.replace(/\\([^\p{L}\p{N}\s])/gu, '$1')
  return [...shown.matchAll(links.start)].some(({ index }) =>
    bareAddress(shown.slice(index), links),
  )
}

/** A group of a match: empty where the group took no part in it. */
function group(found: RegExpExecArray | null, at: number): string {
  return found?.[at] ?? ''
}

/** A line of the text; past its end, an empty one. */
function lineAt(lines: readonly string[], at: number): string {
  return lines[at] ?? ''
}

function pushText(out: DiscordInline[], text: string): void {
  const last = out.at(-1)
  if (last?.type === 'text') {
    last.text += text
  } else {
    out.push({ type: 'text', text })
  }
}

/**
 * The marks, links and tokens of one line. With `marksOnly`, links and tokens are left as they
 * are written, as Discord leaves them in an embed's title or a field's name.
 */
export function parseInline(src: string, marksOnly = false, links = WEB): DiscordLine {
  const out: DiscordInline[] = []
  let rest = src
  // The character before `rest`, which `_` and `__` look at.
  let before = ''
  const take = (raw: string): void => {
    before = raw.slice(-1)
    rest = rest.slice(raw.length)
  }
  while (rest) {
    let found: RegExpExecArray | null
    const address = bareAddress(rest, links)
    const afterWord = WORD.test(before)
    const { over, mark } = signsOver(rest, afterWord, links)
    if (over > 0) {
      // `before` stays what stands ahead of them, since they are no word.
      pushText(out, rest.slice(0, over))
      rest = rest.slice(over)
      continue
    }
    if ((found = ESCAPE.exec(rest))) {
      pushText(out, group(found, 1))
    } else if (marksOnly && (address || (found = links.whole.exec(rest)))) {
      const whole = address || group(found, 0)
      pushText(out, whole)
      take(whole)
      continue
    } else if ((found = links.angle.exec(rest)) && taken(group(found, 1))) {
      const href = group(found, 1)
      out.push({ type: 'link', href, form: 'angle', children: [{ type: 'text', text: href }] })
    } else if ((found = TOKEN.exec(rest))) {
      const token = readToken(found[0])
      if (token) {
        out.push({ type: 'token', raw: found[0], token })
      }
    } else if (address) {
      const children: DiscordInline[] = [{ type: 'text', text: address }]
      out.push({ type: 'link', href: address, form: 'bare', children })
      take(address)
      continue
    } else if ((found = links.masked.exec(rest))) {
      const href = group(found, 2) || group(found, 3)
      if (holdsAddress(group(found, 1), links) || !taken(href)) {
        pushText(out, found[0])
        take(found[0])
        continue
      }
      const link: DiscordInline = {
        type: 'link',
        href,
        form: found[2] ? 'masked-angle' : 'masked',
        // Its words hold marks alone: a token or an address there shows as it is written.
        children: parseInline(group(found, 1), true, links),
      }
      if (found[4]) {
        link.title = found[4].replace(/\\"/g, '"')
      }
      out.push(link)
    } else if ((found = CODE_FENCE_INLINE.exec(rest)) || (found = CODE.exec(rest))) {
      out.push({ type: 'code', text: group(found, found.length - 1) })
    } else if ((found = SPOILER.exec(rest))) {
      out.push({ type: 'spoiler', children: parseInline(group(found, 1), marksOnly, links) })
    } else if ((found = BOLD.exec(mark))) {
      out.push({ type: 'bold', children: parseInline(group(found, 1), marksOnly, links) })
    } else if (!afterWord && (found = ITALIC_UNDERSCORE.exec(mark))) {
      out.push({ type: 'italic', children: parseInline(group(found, 1), marksOnly, links) })
    } else if (!afterWord && (found = UNDERLINE.exec(mark))) {
      out.push({ type: 'underline', children: parseInline(group(found, 1), marksOnly, links) })
    } else if ((found = ITALIC_STAR.exec(mark))) {
      out.push({ type: 'italic', children: parseInline(group(found, 1), marksOnly, links) })
    } else if ((found = STRIKE.exec(rest))) {
      out.push({ type: 'strike', children: parseInline(group(found, 1), marksOnly, links) })
    } else {
      const plain = links.plain.exec(rest)?.[0] ?? rest.charAt(0)
      pushText(out, plain)
      take(plain)
      continue
    }
    take(found[0])
  }
  return out
}

const HEADING = /^(#{1,3}) +(\S.*)$/
const SUBTEXT = /^-# +(\S.*)$/
const LIST_ITEM = /^( *)([-*]|\d{1,9}\.) +(\S.*)$/
const QUOTE_LINE = /^>(?: |$)/
const CODE_FENCE = /^```(?:([\w+\-.#]*)\n)?([\s\S]+?)```/

interface ListLine {
  indent: number
  ordered: boolean
  number: number
  text: string
}

function listLine(line: string): ListLine | null {
  const found = LIST_ITEM.exec(line)
  if (!found) {
    return null
  }
  const marker = group(found, 2)
  return {
    indent: group(found, 1).length,
    ordered: /\d/.test(marker),
    number: Number.parseInt(marker, 10),
    text: group(found, 3),
  }
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length
}

/**
 * A list from `lines[at]`, whose items start at `indent`: each item's first line, and below it
 * the lines set in further, which hold a list of their own or more of the item's words.
 */
function readList(
  lines: readonly string[],
  at: number,
  first: ListLine,
  links: LinkRules,
): { block: DiscordBlock; next: number } {
  const items: DiscordBlock[][] = []
  let i = at
  while (i < lines.length) {
    const item = listLine(lineAt(lines, i))
    if (item?.indent !== first.indent || item.ordered !== first.ordered) {
      break
    }
    const content: DiscordBlock[] = [
      { type: 'line', children: parseInline(item.text, false, links) },
    ]
    i++
    while (i < lines.length) {
      const line = lineAt(lines, i)
      const nested = listLine(line)
      if (nested && nested.indent > first.indent) {
        const read = readList(lines, i, nested, links)
        content.push(read.block)
        i = read.next
      } else if (!nested && line.trim() && indentOf(line) > first.indent) {
        content.push({ type: 'line', children: parseInline(line.trim(), false, links) })
        i++
      } else {
        break
      }
    }
    items.push(content)
  }
  return {
    block: { type: 'list', ordered: first.ordered, start: first.ordered ? first.number : 1, items },
    next: i,
  }
}

function readBlocks(lines: readonly string[], inQuote: boolean, links: LinkRules): DiscordBlock[] {
  const blocks: DiscordBlock[] = []
  let i = 0
  while (i < lines.length) {
    const line = lineAt(lines, i)
    if (line.startsWith('```')) {
      const rest = lines.slice(i).join('\n')
      const fence = CODE_FENCE.exec(rest)
      // A fence that closes at the end of a line is a block; one with words after it on the same
      // line is read as the line it sits in.
      if (fence && (rest.length === fence[0].length || rest.charAt(fence[0].length) === '\n')) {
        blocks.push({
          type: 'code',
          language: group(fence, 1),
          text: group(fence, 2).replace(/\n$/, ''),
        })
        i += fence[0].split('\n').length
        continue
      }
    }
    if (!inQuote && line.startsWith('>>> ')) {
      const rest = [line.slice(4), ...lines.slice(i + 1)]
      blocks.push({ type: 'quote', toEnd: true, children: readBlocks(rest, true, links) })
      break
    }
    if (!inQuote && QUOTE_LINE.test(line)) {
      const quoted: string[] = []
      while (i < lines.length && QUOTE_LINE.test(lineAt(lines, i))) {
        quoted.push(lineAt(lines, i).replace(QUOTE_LINE, ''))
        i++
      }
      blocks.push({ type: 'quote', toEnd: false, children: readBlocks(quoted, true, links) })
      continue
    }
    const heading = HEADING.exec(line)
    const subtext = SUBTEXT.exec(line)
    const item = listLine(line)
    if (heading) {
      const level = group(heading, 1).length as 1 | 2 | 3
      blocks.push({
        type: 'heading',
        level,
        children: parseInline(group(heading, 2), false, links),
      })
    } else if (subtext) {
      blocks.push({ type: 'subtext', children: parseInline(group(subtext, 1), false, links) })
    } else if (item) {
      const read = readList(lines, i, item, links)
      blocks.push(read.block)
      i = read.next
      continue
    } else {
      blocks.push({ type: 'line', children: line ? parseInline(line, false, links) : [] })
    }
    i++
  }
  return blocks
}

/**
 * A message's text, an embed's words or a field's value, as Discord reads it. Blank lines at
 * either end are left out, as Discord leaves them out of a message.
 */
export function parseDiscord(text: string, links = WEB): DiscordBlock[] {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
  return lines.length === 1 && lines[0] === '' ? [] : readBlocks(lines, false, links)
}
