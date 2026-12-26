<script setup lang="ts">
// The one Markdown editor: formatted text on screen, Markdown in the model. A toolbar above the
// text offers what the dialect can write, and Markdown typed straight in (`# `, `> `, `- `,
// `**bold**`) takes its form as it is typed.
//
// `dialect` says which Markdown it writes: `commonmark` for an app's own pages, or `discord` for
// text that is posted to Discord, where `__` is underline, `**` is bold, every line is its own,
// and mentions, channels, roles, emoji and times show by the names the app gives (`names`) and
// are suggested as the person types `@`, `#`, `:` or `/` (`suggest`). `profile` narrows it for
// one field: `inline`, marks only, on one line, for a title; `plain`, no Markdown at all.
//
// It sits in a `group` KitFormField, whose caption names it (`labelledBy`), and takes the
// field's `id`, `describedBy` and `invalid` as every control does. `limit` counts the Markdown it
// writes, which is what a server and Discord count. Icons come in through the `tool-<name>`
// slots (`tool-bold`, `tool-heading-2`); a tool with none shows a sign of its own. The Time
// popover's date picker and select take theirs through the slots those take (`open-icon`,
// `previous-icon`, `next-icon`, `chevron`, `check`), so the app's icons are its own there too.
// Every word it writes, its tools' names among them, is the app's to change (`words`, over
// MARKDOWN_EDITOR_WORDS).
//
// An app's own pieces come in through `extensions`, each with its Markdown and its tools, which
// stand as a group of their own: each shown only while it applies to the text at the cursor, and
// any of them a menu of items to choose from, where focus goes back to the text once one runs.
//
// The toolbar's tools wrap onto as many rows as they need, the rows chosen from the tools' widths
// as the page lays them out (`toolRows`), so no row is left holding a single tool, and a row
// starts where a group of tools does wherever it can.
//
// The toolbar's last tool, in its far corner, shows the text as its Markdown in place, and shows it
// formatted again (`view`, which an app may start at `markdown` or keep with `v-model:view`), in
// the `full` profile unless the app turns it off (`viewToggle`). The Markdown is a plain text
// box, the field's control while it shows, and what is typed there is the value as it is typed.
// Switching back reads it through the dialect's own reading, as a value an app sets is read, so
// a switch by itself never changes the value: only an edit does.
//
// It is the package's `/editor` entry, which an app loads on first use, so a page with no editor
// never carries TipTap.
import {
  computed,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from 'vue'
import type { Editor } from '@tiptap/core'
import {
  DropdownMenuContent,
  DropdownMenuRoot,
  DropdownMenuTrigger,
  Toggle,
  ToolbarButton,
  ToolbarRoot,
  ToolbarSeparator,
} from 'reka-ui'
import KitButton from '../components/KitButton.vue'
import KitDatePicker from '../components/KitDatePicker.vue'
import KitFormField from '../components/KitFormField.vue'
import KitGlyph from '../components/KitGlyph.vue'
import KitIconButton from '../components/KitIconButton.vue'
import KitMenuItem from '../components/KitMenuItem.vue'
import KitPopover from '../components/KitPopover.vue'
import KitSelect from '../components/KitSelect.vue'
import KitTextField from '../components/KitTextField.vue'
import { useGrow } from '../components/grow'
import { toolRows } from './rows'
import { formatCount } from '../format'
import {
  formatTime,
  lookUp,
  roleColor,
  type KitDiscordLookup,
  type KitDiscordNames,
  type KitDiscordRole,
  type KitDiscordTimeStyle,
} from '../discord/tokens'
import { createEngine, type Engine } from './engine'
import {
  discordSuggestions,
  type KitDiscordSuggest,
  type KitDiscordSuggestion,
  type SuggestionList,
} from './suggest'
import {
  POPOVER_TOOLS,
  kitTools,
  toolsOf,
  type KitEditorExtension,
  type KitEditorMenuItem,
  type KitEditorTool,
  type KitEditorView,
} from './tools'
import { MARKDOWN_EDITOR_WORDS } from './words'
import type { KitMarkdownEditorWords } from './words'
import type { KitEditorDialect, KitEditorProfile } from './writer'

const props = withDefaults(
  defineProps<{
    id?: string
    /** The caption that names it: a `group` KitFormField's. */
    labelledBy?: string
    /** Its name, where no caption names it. */
    label?: string
    /** The ids of the text that describes it: its error and hint, from KitFormField. */
    describedBy?: string
    invalid?: boolean
    /** Which Markdown it writes. */
    dialect?: KitEditorDialect
    /** How much of it this field takes: all of it, marks on one line, or no Markdown. */
    profile?: KitEditorProfile
    /** The heading levels its toolbar offers; it reads every level its dialect has. */
    headings?: readonly number[]
    /** The app's own pieces, each with its Markdown and its tool. Read once, as it mounts. */
    extensions?: readonly KitEditorExtension[]
    /** What Discord's tokens in the text name. */
    names?: KitDiscordNames
    /** The words the app puts an address in the place of as it posts, such as `$URL`. */
    addresses?: readonly string[]
    /** Asked for suggestions as `@`, `#`, `:` or `/` is typed, in the Discord dialect. */
    suggest?: KitDiscordSuggest
    /** The most characters its Markdown may hold, as the server checks it; no count without one. */
    limit?: number
    /** Shown while it is empty; never its name. */
    placeholder?: string
    disabled?: boolean
    /** What the toolbar is called to a screen reader. */
    toolbarLabel?: string
    /** Offers the toolbar's toggle between the formatted text and its Markdown, in `full`. */
    viewToggle?: boolean
    /** The words to write in place of the editor's own, any or all of them. */
    words?: Partial<KitMarkdownEditorWords>
  }>(),
  {
    id: undefined,
    labelledBy: undefined,
    label: undefined,
    describedBy: undefined,
    invalid: false,
    dialect: 'commonmark',
    profile: 'full',
    headings: undefined,
    extensions: () => [],
    names: () => ({}),
    addresses: () => [],
    suggest: undefined,
    limit: Infinity,
    placeholder: '',
    disabled: false,
    toolbarLabel: 'Formatting',
    viewToggle: true,
    words: () => ({}),
  },
)

const emit = defineEmits<{ blur: [] }>()
const model = defineModel<string>({ required: true })
/** What it shows: the text formatted, or its Markdown, in the `full` profile. */
const view = defineModel<KitEditorView>('view', { default: 'formatted' })

defineSlots<
  Record<`tool-${string}`, () => unknown> & {
    /** The Time popover's calendar button's icon, as KitDatePicker's `open-icon`. */
    'open-icon'?: () => unknown
    /** Its calendar's previous month's icon. */
    'previous-icon'?: () => unknown
    /** Its calendar's next month's icon. */
    'next-icon'?: () => unknown
    /** The icon that shows its select opens, as KitSelect's `chevron`. */
    chevron?: () => unknown
    /** The mark beside its select's chosen option. */
    check?: () => unknown
  }
>()

const said = computed<KitMarkdownEditorWords>(() => ({ ...MARKDOWN_EDITOR_WORDS, ...props.words }))

const surface = useTemplateRef<HTMLDivElement>('surface')
const frame = useTemplateRef<HTMLDivElement>('frame')
const engine = shallowRef<Engine | null>(null)
/** The Markdown as of the last change, so only a real change reaches the model. */
let current = ''

const markdownBox = useTemplateRef<HTMLTextAreaElement>('markdownBox')
/** Whether its Markdown shows in place of the formatted text, which only `full` offers. */
const showingMarkdown = computed(() => props.profile === 'full' && view.value === 'markdown')
/** The tools that change the text: off while it is, and while its Markdown shows. */
const toolsOff = computed(() => props.disabled || showingMarkdown.value)
/**
 * The value the formatted text stands for. Markdown typed in its place changes the value and
 * leaves this as it was, so the text is read again on the way back only when it changed.
 */
let stoodFor = ''

useGrow(markdownBox, () => true, model)

const ownId = useId()
const textId = computed(() => props.id ?? `${ownId}-text`)
const countId = `${ownId}-count`
const listId = `${ownId}-suggestions`

// The count, as KitTextarea keeps it: in code points, announced as the remainder runs low.
const warnAt = 20
const used = computed(() => Array.from(model.value).length)
const counted = computed(() => Number.isFinite(props.limit))
const left = computed(() => props.limit - used.value)
const over = computed(() => left.value < 0)
const count = computed(() => {
  const shown = said.value.count(formatCount(used.value), formatCount(props.limit))
  return over.value ? `${shown} ${said.value.countOver(formatCount(-left.value))}` : shown
})
const countAnnouncement = computed(() => {
  if (!counted.value || left.value > warnAt) {
    return ''
  }
  return over.value
    ? said.value.charactersOver(formatCount(-left.value))
    : said.value.charactersLeft(formatCount(left.value))
})

// -- Names ------------------------------------------------------------------------------------
// What a choice from the suggestions names, kept so it shows by name even where the app's own
// names don't hold it yet. The app's names win.
interface Learned {
  members: Map<string, string>
  roles: Map<string, KitDiscordRole>
  channels: Map<string, string>
  emoji: Map<string, string>
}

const learned = shallowRef<Learned>({
  members: new Map(),
  roles: new Map(),
  channels: new Map(),
  emoji: new Map(),
})

function merged<T>(
  ours: ReadonlyMap<string, T>,
  theirs: KitDiscordLookup<T> | undefined,
): ReadonlyMap<string, T> {
  const out = new Map(ours)
  if (theirs instanceof Map) {
    theirs.forEach((value, id) => out.set(id, value))
  } else if (theirs) {
    Object.entries(theirs).forEach(([id, value]) => out.set(id, value))
  }
  return out
}

const names = computed<KitDiscordNames>(() => ({
  ...props.names,
  members: merged(learned.value.members, props.names.members),
  roles: merged(learned.value.roles, props.names.roles),
  channels: merged(learned.value.channels, props.names.channels),
  emoji: merged(learned.value.emoji, props.names.emoji),
}))

function learn(item: KitDiscordSuggestion): void {
  const next = { ...learned.value }
  if (item.kind === 'member') {
    next.members = new Map(next.members).set(item.id, item.name)
  } else if (item.kind === 'role') {
    next.roles = new Map(next.roles).set(item.id, { name: item.name, color: item.color })
  } else if (item.kind === 'channel') {
    next.channels = new Map(next.channels).set(item.id, item.name)
  } else if (item.kind === 'emoji' && item.id && item.image) {
    next.emoji = new Map(next.emoji).set(item.id, item.image)
  }
  learned.value = next
}

watch(names, () => engine.value?.redrawTokens())

// -- Suggestions --------------------------------------------------------------------------------
const list = shallowRef<SuggestionList | null>(null)
const active = ref(0)
const listPlace = ref({ top: 0, left: 0 })

function optionId(index: number): string {
  return `${listId}-${String(index)}`
}

function suggestionWords(item: KitDiscordSuggestion): string {
  switch (item.kind) {
    case 'member':
    case 'role':
      return `@${item.name}`
    case 'channel':
      return `#${item.name}`
    case 'emoji':
      return item.text ? `${item.text} :${item.name}:` : `:${item.name}:`
    case 'command':
      return `/${item.name}`
  }
}

const listAnnouncement = computed(() => {
  const size = list.value?.items.length ?? 0
  return size ? said.value.suggestionsFound(formatCount(size), size) : ''
})

function place(rect: DOMRect | null): void {
  const box = frame.value?.getBoundingClientRect()
  if (!rect || !box) {
    return
  }
  listPlace.value = {
    top: rect.bottom - box.top + 4,
    left: Math.max(0, Math.min(rect.left - box.left, box.width - 240)),
  }
}

const suggestions = discordSuggestions({
  suggest: () => props.suggest,
  onList: (next) => {
    if (!next || next.items !== list.value?.items) {
      active.value = 0
    }
    list.value = next
    if (next) {
      place(next.rect)
    }
  },
  onKey: (event) => {
    const open = list.value
    if (!open) {
      return false
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1
      active.value = (active.value + step + open.items.length) % open.items.length
      return true
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      const item = open.items[active.value]
      if (item) {
        open.choose(item)
      }
      return true
    }
    return false
  },
  onChoose: learn,
})

// -- The toolbar --------------------------------------------------------------------------------
const headingLevels = computed(
  () => props.headings ?? (props.dialect === 'discord' ? [1, 2, 3] : [2, 3]),
)
const appGroups = props.extensions.map(toolsOf)
/** Every tool, shown or not, in its group. */
const allGroups = computed(() =>
  [...kitTools(props.dialect, props.profile, headingLevels.value, said.value), ...appGroups].filter(
    (group) => group.length,
  ),
)
const allTools = computed(() => allGroups.value.flat())
/** Which tools that ask apply to the text at the cursor, refreshed with `pressed`. */
const applying = ref<Record<string, boolean>>({})
// Each group keyed by its place among them all, so a tool that comes or goes at a group's start
// leaves the rest of its group's buttons, and the focus on one, where they were.
const groups = computed(() =>
  allGroups.value
    .map((group, at) => ({
      key: String(at),
      tools: group.filter((tool) => !tool.applies || applying.value[tool.name] === true),
    }))
    .filter((group) => group.tools.length),
)
const tools = computed(() => groups.value.flatMap((group) => group.tools))

// -- The toolbar's rows -------------------------------------------------------------------------
// Until the tools are measured, and in a page that lays nothing out, the browser wraps them as
// they fall. Once measured, a break goes before each row's first tool after the first row, in
// place of the separator where a group starts a row.
const toolsBox = useTemplateRef<HTMLDivElement>('toolsBox')
/** The tools that start a row after the first, by name. */
const rowStarts = shallowRef<ReadonlySet<string>>(new Set())
// A separator's width with its margins, kept from when one was drawn, since a row may start at
// every group, leaving none to measure.
let separatorWidth = 0
let measuredWidth = -1

function startsRow(name: string): boolean {
  return rowStarts.value.has(name)
}

function outerWidth(element: Element): number {
  const style = getComputedStyle(element)
  return (
    element.getBoundingClientRect().width +
    (parseFloat(style.marginInlineStart) || 0) +
    (parseFloat(style.marginInlineEnd) || 0)
  )
}

/** Measures the tools and chooses where each row starts. */
function balanceRows(): void {
  const box = toolsBox.value
  if (!box) {
    return
  }
  const width = box.getBoundingClientRect().width
  const shown = tools.value
  const buttons = [...box.querySelectorAll(':scope > .kit-markdown-editor__tool')]
  measuredWidth = width
  // Nothing laid out (a hidden editor, a page with no layout), or the tools not yet drawn.
  if (width <= 0 || buttons.length !== shown.length) {
    return
  }
  for (const separator of box.querySelectorAll(':scope > .kit-markdown-editor__separator')) {
    separatorWidth = outerWidth(separator)
  }
  const groupStarts = new Set<number>()
  let at = 0
  for (const group of groups.value) {
    if (at > 0) {
      groupStarts.add(at)
    }
    at += group.tools.length
  }
  const starts = toolRows({
    width,
    tools: buttons.map((button) => button.getBoundingClientRect().width),
    groupStarts,
    separator: separatorWidth,
    gap: parseFloat(getComputedStyle(box).columnGap) || 0,
  })
  const names = new Set(shown.filter((_, index) => starts.includes(index)).map((tool) => tool.name))
  const kept = rowStarts.value
  if (names.size !== kept.size || [...names].some((name) => !kept.has(name))) {
    rowStarts.value = names
  }
}

// The rows are chosen again when the toolbar's width changes, a frame later, so the change they
// make lands outside the observer's own round, and when its tools change.
let rowWatcher: ResizeObserver | undefined
let rowFrame = 0
watch(
  toolsBox,
  (box, old) => {
    if (old) {
      rowWatcher?.unobserve(old)
    }
    if (!box || typeof ResizeObserver === 'undefined') {
      return
    }
    rowWatcher ??= new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width !== measuredWidth) {
        cancelAnimationFrame(rowFrame)
        rowFrame = requestAnimationFrame(() => {
          rowFrame = 0
          balanceRows()
        })
      }
    })
    rowWatcher.observe(box)
    balanceRows()
  },
  { flush: 'post' },
)
watch(() => tools.value.map((tool) => tool.name).join(' '), balanceRows, { flush: 'post' })

/**
 * A tool's sign where the app gives no icon: one of the kit's drawn marks, or its letters drawn in
 * the style it applies. Either stands for an icon, which the button's name says in words.
 */
function ToolSign(sign: { tool: KitEditorTool }) {
  const { tool } = sign
  return tool.icon
    ? h(KitGlyph, { name: tool.icon })
    : h('span', {
        class: 'kit-markdown-editor__glyph',
        'data-tool': tool.name,
        'data-glyph': tool.glyph,
      })
}

/** Which toggles the text at the cursor has, refreshed after every change of the selection. */
const pressed = ref<Record<string, boolean>>({})

function sync(): void {
  const editor = engine.value?.editor
  if (!editor) {
    return
  }
  pressed.value = Object.fromEntries(
    allTools.value.map((tool) => [tool.name, tool.isActive?.(editor) ?? false]),
  )
  applying.value = Object.fromEntries(
    allTools.value.map((tool) => [tool.name, tool.applies?.(editor) ?? true]),
  )
}

function use(tool: KitEditorTool | undefined): void {
  const editor = engine.value?.editor
  if (tool && editor && !toolsOff.value) {
    tool.run?.(editor)
  }
}

/** A menu tool's items, asked for as its menu opens. */
function menuOf(tool: KitEditorTool): KitEditorMenuItem[] {
  const editor = engine.value?.editor
  return editor ? (tool.menu?.(editor) ?? []) : []
}

/** Runs a menu's item, focus going back to the text as the menu closes. */
function choose(item: KitEditorMenuItem): void {
  const editor = engine.value?.editor
  if (editor && !toolsOff.value) {
    doneInPopover = true
    item.run(editor)
  }
}

// -- Links --------------------------------------------------------------------------------------
// A popover's form, once done, sends focus back to the text it changed, so the person types on
// where they were; Escape leaves it on the tool, as a popover does.
let doneInPopover = false

function backToText(event: Event): void {
  if (doneInPopover) {
    doneInPopover = false
    event.preventDefault()
    engine.value?.editor.commands.focus()
  }
}

/** Closes a popover whose form has done its work. */
function finish(open: { value: boolean }): void {
  doneInPopover = true
  open.value = false
}

const linkOpen = ref(false)
const linkHref = ref('')
const linkError = ref('')

watch(linkOpen, (open) => {
  const editor = engine.value?.editor
  if (open && editor) {
    use(tools.value.find((tool) => tool.name === 'link'))
    linkHref.value = String(editor.getAttributes('link').href ?? '')
    linkError.value = ''
  }
})

/** What the address box shows while it is empty. */
const LINK_PLACEHOLDER = 'https://'

/** Whether an address starts with a word the app puts one in the place of. */
function filledIn(address: string): boolean {
  return props.addresses.some((word) => address.startsWith(word)) && !/\s/.test(address)
}

/** The address as a link takes it: a bare `example.com` gains `https://`. */
function linkAddress(typed: string): string {
  const address = typed.trim()
  return filledIn(address) || /^[a-z][a-z0-9+.-]*:/i.test(address) ? address : `https://${address}`
}

function applyLink(): void {
  const editor = engine.value?.editor
  if (!editor) {
    return
  }
  if (!linkHref.value.trim()) {
    removeLink()
    return
  }
  const href = linkAddress(linkHref.value)
  const allowed =
    props.dialect === 'discord' ? /^https?:\/\/\S+$/i : /^(?:https?:\/\/|mailto:)\S+$/i
  if (!filledIn(href) && !allowed.test(href)) {
    linkError.value =
      props.dialect === 'discord' ? said.value.linkWebOnly : said.value.linkWebOrEmail
    return
  }
  const chain = editor.chain().focus()
  if (editor.state.selection.empty && !editor.isActive('link')) {
    chain
      .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
      .unsetMark('link')
      .run()
  } else {
    chain.extendMarkRange('link').setLink({ href }).run()
  }
  finish(linkOpen)
}

function removeLink(): void {
  engine.value?.editor.chain().focus().extendMarkRange('link').unsetLink().run()
  finish(linkOpen)
}

// -- Times --------------------------------------------------------------------------------------
// The moment as KitDatePicker keeps it, typed in the person's own time zone: it starts at the
// top of the hour now.
const timeOpen = ref(false)
const timeMoment = ref('')
const timeStyle = ref<KitDiscordTimeStyle>('f')
const timeError = ref('')

watch(timeOpen, (open) => {
  if (open) {
    use(tools.value.find((tool) => tool.name === 'time'))
    const hour = new Date()
    hour.setMinutes(0, 0, 0)
    timeMoment.value = hour.toISOString()
    timeError.value = ''
  }
})

/** The moment chosen, in seconds. */
const timeChosen = computed(() => {
  const at = Date.parse(timeMoment.value)
  return Number.isNaN(at) ? null : Math.floor(at / 1000)
})

const TIME_STYLES: readonly KitDiscordTimeStyle[] = ['f', 'F', 'd', 'D', 't', 'T', 'R']

const timeStyles = computed(() =>
  TIME_STYLES.map((value) => {
    const words = said.value.timeStyles[value]
    const example =
      timeChosen.value === null ? null : formatTime(timeChosen.value, value, names.value)
    return { value, label: example ? `${words}: ${example}` : words }
  }),
)

function insertTime(): void {
  const editor = engine.value?.editor
  if (!editor || timeChosen.value === null) {
    timeError.value = said.value.timeMissing
    return
  }
  const raw = `<t:${String(timeChosen.value)}:${timeStyle.value}>`
  editor
    .chain()
    .focus()
    .insertContent([
      { type: 'discordToken', attrs: { raw } },
      { type: 'text', text: ' ' },
    ])
    .run()
  finish(timeOpen)
}

// -- The text -----------------------------------------------------------------------------------
const focused = ref(false)
/** Set while the focus moves from the text to its Markdown or back, which leaves no field. */
let moving = false

/** The focus has left the text, or its Markdown: the field is left, as a page hears it. */
function leave(): void {
  if (moving) {
    return
  }
  focused.value = false
  emit('blur')
}

const describedBy = computed(
  () => [props.describedBy, counted.value ? countId : ''].filter(Boolean).join(' ') || undefined,
)

/**
 * The editable text's own attributes, which follow the props and the open list. While the
 * Markdown shows in its place, the text is hidden and the Markdown takes its id and its name.
 */
function attributes(): Record<string, string> {
  if (showingMarkdown.value) {
    return {}
  }
  const open = list.value
  const out: Record<string, string> = {
    id: textId.value,
    role: 'textbox',
    'aria-multiline': String(props.profile !== 'inline'),
  }
  if (props.labelledBy) {
    out['aria-labelledby'] = props.labelledBy
  } else {
    out['aria-label'] = props.label ?? said.value.text
  }
  if (describedBy.value) {
    out['aria-describedby'] = describedBy.value
  }
  if (props.invalid || over.value) {
    out['aria-invalid'] = 'true'
  }
  if (props.disabled) {
    out['aria-disabled'] = 'true'
  }
  if (props.dialect === 'discord' && props.profile === 'full' && props.suggest) {
    out['aria-autocomplete'] = 'list'
    if (open) {
      out['aria-controls'] = listId
      out['aria-activedescendant'] = optionId(active.value)
    }
  }
  return out
}

// The editable's attributes are worked out again on each change of the editor's state; a change
// of a prop or of the open option sends it an empty one.
watch(
  [
    () => props.labelledBy,
    () => props.label,
    describedBy,
    () => props.invalid,
    over,
    list,
    active,
    showingMarkdown,
  ],
  () => {
    const editor = engine.value?.editor
    if (editor && !editor.isDestroyed) {
      editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false))
    }
  },
)

function onUpdate(): void {
  const markdown = engine.value?.write() ?? ''
  if (markdown !== current) {
    current = markdown
    stoodFor = markdown
    model.value = markdown
  }
}

onMounted(() => {
  if (!surface.value) {
    return
  }
  const made = createEngine({
    element: surface.value,
    dialect: props.dialect,
    profile: props.profile,
    content: model.value,
    extensions: props.extensions.map((piece) => piece.extension),
    additions: props.dialect === 'discord' && props.profile === 'full' ? [suggestions] : [],
    addresses: () => props.addresses,
    names: () => names.value,
    placeholder: props.placeholder,
    attributes,
    onUpdate,
    onTransaction: sync,
    onFocus: () => {
      focused.value = true
    },
    onBlur: leave,
  })
  made.editor.setEditable(!props.disabled)
  // The starting text as the editor writes it: what a change is measured against, so opening a
  // form never reports an edit nobody made.
  current = made.write()
  stoodFor = model.value
  engine.value = made
  sync()
})

onBeforeUnmount(() => {
  rowWatcher?.disconnect()
  if (rowFrame) {
    cancelAnimationFrame(rowFrame)
  }
  engine.value?.destroy()
  engine.value = null
})

/** Reads the value into the formatted text, which then stands for it. */
function readValue(made: Engine): void {
  made.read(model.value)
  current = made.write()
  stoodFor = model.value
}

// A value set from outside (a reset, a fill) replaces the text; the editor's own changes come
// back here unchanged and are left alone. While the Markdown shows, it is the text, and the
// formatted text is read again only on the way back.
watch(model, (value) => {
  const made = engine.value
  if (made && value !== current && !showingMarkdown.value) {
    readValue(made)
  }
})

// The words that stand for an address say which of the text is a link, so it is read again.
watch(
  () => props.addresses.join('\n'),
  () => {
    if (engine.value) {
      readValue(engine.value)
    }
  },
)

watch(
  () => props.disabled,
  (disabled) => engine.value?.editor.setEditable(!disabled),
)

// -- The Markdown -------------------------------------------------------------------------------
// The toggle is pressed with the text focused, by a mouse that keeps the focus there, or with
// the focus on it, by a key. The focus goes to whichever text then shows, so the person types on,
// or stays on the toggle, as a toggle's does.
let focusFollows = false

function pressToggle(): void {
  const active = document.activeElement
  focusFollows = Boolean(active && frame.value?.contains(active))
}

function toggleView(): void {
  view.value = showingMarkdown.value ? 'formatted' : 'markdown'
}

watch(showingMarkdown, async (markdown) => {
  const made = engine.value
  const follow = focusFollows
  focusFollows = false
  moving = follow
  linkOpen.value = false
  timeOpen.value = false
  // Back from the Markdown, the formatted text reads what was typed, and starts at its start. A
  // value it stands for already, the one set or the one it writes, is left as it is.
  const changed = Boolean(made && !markdown && model.value !== stoodFor && model.value !== current)
  if (made && changed) {
    readValue(made)
  }
  if (markdown) {
    pressed.value = {}
  } else {
    sync()
  }
  if (!follow) {
    return
  }
  await nextTick()
  if (markdown) {
    markdownBox.value?.focus()
    markdownBox.value?.setSelectionRange(0, 0)
  } else {
    made?.editor.commands.focus(changed ? 'start' : null)
  }
  moving = false
})

defineExpose({
  /** The TipTap editor, for an app's own tools. */
  editor: (): Editor | undefined => engine.value?.editor,
  focus: (): void => {
    if (showingMarkdown.value) {
      markdownBox.value?.focus()
    } else {
      engine.value?.editor.commands.focus()
    }
  },
})

function role(item: KitDiscordSuggestion): string | undefined {
  return item.kind === 'role'
    ? roleColor(item.color ?? lookUp(names.value.roles, item.id)?.color)
    : undefined
}
</script>

<template>
  <div
    class="kit-markdown-editor"
    :class="{
      'is-focused': focused,
      'is-invalid': invalid || over,
      'is-disabled': disabled,
      'is-one-line': profile === 'inline',
      'is-discord': dialect === 'discord',
    }"
  >
    <div class="kit-markdown-editor__box">
      <ToolbarRoot
        v-if="groups.length"
        class="kit-markdown-editor__toolbar"
        :aria-label="toolbarLabel"
        :aria-controls="textId"
      >
        <div
          ref="toolsBox"
          class="kit-markdown-editor__tools"
          :class="{ 'is-balanced': rowStarts.size > 0 }"
        >
          <template v-for="(group, at) in groups" :key="group.key">
            <template v-for="(tool, nth) in group.tools" :key="tool.name">
              <span v-if="startsRow(tool.name)" class="kit-markdown-editor__break"></span>
              <ToolbarSeparator
                v-else-if="at > 0 && nth === 0"
                class="kit-markdown-editor__separator"
              />
              <KitPopover
                v-if="tool.name === 'link'"
                v-model:open="linkOpen"
                align="start"
                @close-auto-focus="backToText"
              >
                <template #trigger>
                  <ToolbarButton as-child>
                    <KitIconButton
                      class="kit-markdown-editor__tool"
                      :label="tool.label"
                      :variant="pressed.link ? 'primary' : 'plain'"
                      :disabled="toolsOff"
                      :aria-pressed="pressed.link ? 'true' : 'false'"
                      @mousedown.prevent
                    >
                      <slot :name="`tool-${tool.name}`"><ToolSign :tool="tool" /></slot>
                    </KitIconButton>
                  </ToolbarButton>
                </template>
                <form class="kit-markdown-editor__form" novalidate @submit.prevent="applyLink">
                  <KitFormField v-slot="field" :label="said.linkAddress" :error="linkError">
                    <KitTextField
                      v-bind="field"
                      v-model="linkHref"
                      type="url"
                      inputmode="url"
                      :placeholder="LINK_PLACEHOLDER"
                    />
                  </KitFormField>
                  <div class="kit-markdown-editor__actions">
                    <KitButton type="submit" variant="primary">{{ said.linkApply }}</KitButton>
                    <KitButton v-if="pressed.link" variant="quiet" @click="removeLink">{{
                      said.linkRemove
                    }}</KitButton>
                  </div>
                </form>
              </KitPopover>
              <KitPopover
                v-else-if="tool.name === 'time'"
                v-model:open="timeOpen"
                align="start"
                @close-auto-focus="backToText"
              >
                <template #trigger>
                  <ToolbarButton as-child>
                    <KitIconButton
                      class="kit-markdown-editor__tool"
                      :label="tool.label"
                      variant="plain"
                      :disabled="toolsOff"
                      @mousedown.prevent
                    >
                      <slot :name="`tool-${tool.name}`"><ToolSign :tool="tool" /></slot>
                    </KitIconButton>
                  </ToolbarButton>
                </template>
                <form class="kit-markdown-editor__form" novalidate @submit.prevent="insertTime">
                  <KitFormField
                    v-slot="field"
                    :label="said.timeMoment"
                    :hint="said.timeMomentHint"
                    :error="timeError"
                    group
                  >
                    <KitDatePicker
                      v-bind="field"
                      v-model="timeMoment"
                      time
                      :open-label="said.openCalendar"
                      :previous-label="said.previousMonth"
                      :next-label="said.nextMonth"
                    >
                      <template v-if="$slots['open-icon']" #open-icon>
                        <slot name="open-icon" />
                      </template>
                      <template v-if="$slots['previous-icon']" #previous-icon>
                        <slot name="previous-icon" />
                      </template>
                      <template v-if="$slots['next-icon']" #next-icon>
                        <slot name="next-icon" />
                      </template>
                    </KitDatePicker>
                  </KitFormField>
                  <KitFormField v-slot="field" :label="said.timeStyle">
                    <KitSelect v-bind="field" v-model="timeStyle" :options="timeStyles">
                      <template v-if="$slots.chevron" #chevron><slot name="chevron" /></template>
                      <template v-if="$slots.check" #check><slot name="check" /></template>
                    </KitSelect>
                  </KitFormField>
                  <div class="kit-markdown-editor__actions">
                    <KitButton type="submit" variant="primary">{{ said.timeInsert }}</KitButton>
                  </div>
                </form>
              </KitPopover>
              <DropdownMenuRoot v-else-if="tool.menu" :modal="false">
                <DropdownMenuTrigger as-child>
                  <ToolbarButton as-child>
                    <KitIconButton
                      class="kit-markdown-editor__tool"
                      :label="tool.label"
                      variant="plain"
                      :disabled="toolsOff"
                      @mousedown.prevent
                    >
                      <slot :name="`tool-${tool.name}`"><ToolSign :tool="tool" /></slot>
                    </KitIconButton>
                  </ToolbarButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  class="kit-option-list kit-menu"
                  :aria-label="tool.label"
                  align="start"
                  :side-offset="4"
                  :collision-padding="8"
                  @close-auto-focus="backToText"
                >
                  <div class="kit-option-list__viewport">
                    <KitMenuItem
                      v-for="item in menuOf(tool)"
                      :key="item.label"
                      @select="choose(item)"
                    >
                      {{ item.label }}
                    </KitMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenuRoot>
              <ToolbarButton v-else-if="tool.isActive && !POPOVER_TOOLS.has(tool.name)" as-child>
                <Toggle
                  as-child
                  :model-value="Boolean(pressed[tool.name])"
                  @update:model-value="use(tool)"
                >
                  <KitIconButton
                    class="kit-markdown-editor__tool"
                    :label="tool.label"
                    :variant="pressed[tool.name] ? 'primary' : 'plain'"
                    :disabled="toolsOff"
                    @mousedown.prevent
                  >
                    <slot :name="`tool-${tool.name}`"><ToolSign :tool="tool" /></slot>
                  </KitIconButton>
                </Toggle>
              </ToolbarButton>
              <ToolbarButton v-else as-child>
                <KitIconButton
                  class="kit-markdown-editor__tool"
                  :label="tool.label"
                  variant="plain"
                  :disabled="toolsOff"
                  @mousedown.prevent
                  @click="use(tool)"
                >
                  <slot :name="`tool-${tool.name}`"><ToolSign :tool="tool" /></slot>
                </KitIconButton>
              </ToolbarButton>
            </template>
          </template>
        </div>
        <ToolbarButton v-if="viewToggle && profile === 'full'" as-child>
          <Toggle as-child :model-value="showingMarkdown" @update:model-value="toggleView">
            <KitIconButton
              class="kit-markdown-editor__tool kit-markdown-editor__view"
              :label="said.markdown"
              :variant="showingMarkdown ? 'primary' : 'plain'"
              :disabled="disabled"
              @mousedown.prevent="pressToggle"
            >
              <slot name="tool-markdown"><KitGlyph name="markdown" /></slot>
            </KitIconButton>
          </Toggle>
        </ToolbarButton>
      </ToolbarRoot>

      <div ref="frame" class="kit-markdown-editor__frame">
        <div ref="surface" class="kit-markdown-editor__surface" :hidden="showingMarkdown"></div>
        <textarea
          v-if="showingMarkdown"
          :id="textId"
          ref="markdownBox"
          v-model="model"
          class="kit-markdown-editor__markdown"
          :aria-labelledby="labelledBy"
          :aria-label="labelledBy ? undefined : (label ?? said.markdownText)"
          :aria-describedby="describedBy"
          :aria-invalid="invalid || over || undefined"
          :placeholder="placeholder || undefined"
          :disabled="disabled"
          @focus="focused = true"
          @blur="leave"
        ></textarea>
        <div
          v-if="list && !showingMarkdown"
          :id="listId"
          class="kit-option-list kit-markdown-editor__suggestions"
          role="listbox"
          :aria-label="said.suggestions"
          :style="{ top: `${listPlace.top}px`, left: `${listPlace.left}px` }"
        >
          <div class="kit-option-list__viewport">
            <div
              v-for="(item, at) in list.items"
              :id="optionId(at)"
              :key="`${item.kind}-${item.id}-${item.name}`"
              class="kit-option-list__item"
              role="option"
              :aria-selected="at === active ? 'true' : 'false'"
              :data-highlighted="at === active ? '' : undefined"
              tabindex="-1"
              @mousedown.prevent
              @click="list.choose(item)"
              @keydown.enter.prevent="list.choose(item)"
            >
              <svg
                v-if="role(item)"
                class="kit-markdown-editor__dot"
                viewBox="0 0 2 2"
                aria-hidden="true"
              >
                <circle cx="1" cy="1" r="1" :fill="role(item)" />
              </svg>
              <img v-if="item.image" class="kit-markdown-editor__emoji" :src="item.image" alt="" />
              <span>{{ suggestionWords(item) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <p v-if="counted" :id="countId" class="kit-markdown-editor__count" :class="{ 'is-over': over }">
      {{ count }}
    </p>
    <p class="kit-markdown-editor__announcement" aria-live="polite">
      {{ listAnnouncement || countAnnouncement }}
    </p>
  </div>
</template>

<style>
@layer kit {
  .kit-markdown-editor {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-2xs);
    min-width: 0;
  }

  /* The toolbar and the text are one control, edged as a text box is: the bar across its top on
     a surface of its own, and the text under it. */
  .kit-markdown-editor__box {
    box-sizing: border-box;
    min-width: 0;
    border: var(--kit-control-border-width) solid var(--kit-control-border);
    border-radius: var(--kit-radius-md);
    background: var(--kit-field-fill);
  }

  .is-invalid .kit-markdown-editor__box {
    border-color: var(--kit-danger);
    box-shadow: inset 0 0 0 1px var(--kit-danger);
  }

  .is-disabled .kit-markdown-editor__box {
    opacity: 0.6;
  }

  /* The ring goes round the whole box while its text, or its Markdown, has focus; a tool has its
     own. */
  .kit-markdown-editor__box:has(
    .kit-markdown-editor__text:focus-visible,
    .kit-markdown-editor__markdown:focus-visible
  ) {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  /* The tools wrap onto as many rows as they need; the toggle between the text and its Markdown
     stands apart from them in the bar's far corner, so it never takes a row of its own. */
  .kit-markdown-editor__toolbar {
    display: flex;
    align-items: flex-start;
    gap: var(--kit-space-2xs);
    padding: var(--kit-space-2xs);
    border-block-end: var(--kit-control-border-width) solid var(--kit-control-border);
    border-start-start-radius: inherit;
    border-start-end-radius: inherit;
    background: var(--kit-surface-sunken);
  }

  .kit-markdown-editor__tools {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--kit-space-2xs);
    min-width: 0;
  }

  .kit-markdown-editor__toolbar .kit-markdown-editor__view {
    flex: none;
  }

  /* Where the rows are chosen, each after the first starts at a break, which takes a line of its
     own as high as the gap between two rows; the box's own gap between rows goes, or a break's
     line would add a second. */
  .kit-markdown-editor__tools.is-balanced {
    row-gap: 0;
  }

  .kit-markdown-editor__break {
    flex-basis: 100%;
    height: var(--kit-space-2xs);
  }

  .kit-markdown-editor__separator {
    align-self: stretch;
    width: var(--kit-control-border-width);
    margin: var(--kit-space-2xs);
    background: var(--kit-control-border);
  }

  /* A tool is square and close to the next, washed on hover as a plain button is, but never
     underlined: underline is one of the tools, and a tool is no link. Pressed, it is filled. */
  .kit-markdown-editor__toolbar .kit-markdown-editor__tool.kit-button {
    border-radius: var(--kit-radius-sm);
  }

  .kit-markdown-editor__toolbar .kit-markdown-editor__tool.kit-button:hover:not(:disabled) {
    text-decoration: none;
  }

  /* A tool's own sign, where the app gives no icon, drawn in the style it applies. It stands for
     an icon, which the button's name says in words, so it is drawn rather than written: a
     person speaking to their screen says the button's name, not "H2". */
  .kit-markdown-editor__glyph {
    font-family: var(--kit-font-body);
    font-size: var(--kit-text-size-base);
    font-weight: var(--kit-font-weight-strong);
    line-height: 1;
    white-space: nowrap;
  }

  .kit-markdown-editor__glyph::before {
    content: attr(data-glyph) / '';
  }

  .kit-markdown-editor__glyph[data-tool='italic'] {
    font-style: italic;
  }

  .kit-markdown-editor__glyph[data-tool='underline'] {
    text-decoration: underline;
  }

  .kit-markdown-editor__glyph[data-tool='strike'] {
    text-decoration: line-through;
  }

  .kit-markdown-editor__glyph[data-tool='code'],
  .kit-markdown-editor__glyph[data-tool='codeBlock'] {
    font-family: var(--kit-font-code);
  }

  .kit-markdown-editor__frame {
    position: relative;
  }

  .kit-markdown-editor__text {
    box-sizing: border-box;
    min-height: calc(var(--kit-control-height) * 3);
    padding: var(--kit-space-xs) var(--kit-space-sm);
    border-radius: inherit;
    color: var(--kit-text);
    font: inherit;
    line-height: var(--kit-line-height-prose);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    white-space: break-spaces;
    font-variant-ligatures: none;
  }

  .is-one-line .kit-markdown-editor__text {
    min-height: var(--kit-control-height);
  }

  .kit-markdown-editor__text:focus-visible {
    outline: none;
  }

  .is-disabled .kit-markdown-editor__text {
    cursor: not-allowed;
  }

  /* The Markdown, in the text's place: a plain text box in the code font, edged by the box round
     it, and as tall as its text, which the browser sizes where it can and the script where not. */
  .kit-markdown-editor__markdown {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: calc(var(--kit-control-height) * 3);
    margin: 0;
    padding: var(--kit-space-xs) var(--kit-space-sm);
    border: 0;
    border-radius: inherit;
    background: transparent;
    color: var(--kit-text);
    font: inherit;
    font-family: var(--kit-font-code);
    line-height: var(--kit-line-height-prose);
    overflow-wrap: anywhere;
    resize: none;
    field-sizing: content;
  }

  .kit-markdown-editor__markdown:focus-visible {
    outline: none;
  }

  /* The browser's own placeholder gray falls short of AAA; the muted text color holds 7:1. */
  .kit-markdown-editor__markdown::placeholder {
    color: var(--kit-text-muted);
    opacity: 1;
  }

  .kit-markdown-editor__markdown:disabled {
    cursor: not-allowed;
  }

  /* What the editor writes, drawn as a reader will see it. */
  .kit-markdown-editor__text > :first-child {
    margin-top: 0;
  }

  .kit-markdown-editor__text > :last-child {
    margin-bottom: 0;
  }

  .kit-markdown-editor__text p,
  .kit-markdown-editor__text ul,
  .kit-markdown-editor__text ol,
  .kit-markdown-editor__text blockquote,
  .kit-markdown-editor__text pre,
  .kit-markdown-editor__text h1,
  .kit-markdown-editor__text h2,
  .kit-markdown-editor__text h3,
  .kit-markdown-editor__text h4,
  .kit-markdown-editor__text h5,
  .kit-markdown-editor__text h6 {
    margin: 0 0 var(--kit-space-xs);
  }

  .kit-markdown-editor__text h1,
  .kit-markdown-editor__text h2,
  .kit-markdown-editor__text h3,
  .kit-markdown-editor__text h4,
  .kit-markdown-editor__text h5,
  .kit-markdown-editor__text h6 {
    /* A heading in the text is the text's, not one of the page's: an app's base rules for its
       own headings (capitals, wide letters, a color) don't reach it. */
    color: inherit;
    font-family: var(--kit-font-heading);
    font-weight: var(--kit-font-weight-strong);
    line-height: var(--kit-line-height-heading);
    letter-spacing: normal;
    text-transform: none;
  }

  .kit-markdown-editor__text h1 {
    font-size: var(--kit-text-size-xl);
  }

  .kit-markdown-editor__text h2 {
    font-size: var(--kit-text-size-lg);
  }

  .kit-markdown-editor__text h3 {
    font-size: var(--kit-text-size-md);
  }

  .kit-markdown-editor__text h4,
  .kit-markdown-editor__text h5,
  .kit-markdown-editor__text h6 {
    font-size: var(--kit-text-size-base);
  }

  .kit-markdown-editor__text ul,
  .kit-markdown-editor__text ol {
    padding-inline-start: var(--kit-space-lg);
  }

  .kit-markdown-editor__text blockquote {
    margin-inline: 0;
    padding-inline-start: var(--kit-space-sm);
    border-inline-start: var(--kit-space-2xs) solid var(--kit-control-border);
  }

  .kit-markdown-editor__text code,
  .kit-markdown-editor__text pre,
  .kit-markdown-editor__source {
    border-radius: var(--kit-radius-sm);
    background: var(--kit-surface-sunken);
    font-family: var(--kit-font-code);
    font-size: var(--kit-text-size-sm);
  }

  .kit-markdown-editor__text code {
    padding: 0 var(--kit-space-2xs);
  }

  .kit-markdown-editor__text pre {
    padding: var(--kit-space-xs) var(--kit-space-sm);
    white-space: pre-wrap;
  }

  .kit-markdown-editor__text pre code {
    padding: 0;
    background: none;
  }

  .kit-markdown-editor__text a {
    color: var(--kit-accent);
  }

  .kit-markdown-editor__text hr {
    border: 0;
    border-block-start: var(--kit-control-border-width) solid var(--kit-hairline);
  }

  /* In Discord every line is its own, with no gap between one and the next. */
  .is-discord .kit-markdown-editor__text p,
  .is-discord .kit-markdown-editor__text ul,
  .is-discord .kit-markdown-editor__text ol,
  .is-discord .kit-markdown-editor__text blockquote {
    margin-block-end: 0;
  }

  .kit-markdown-editor__source {
    padding: 0 var(--kit-space-2xs);
    white-space: pre-wrap;
  }

  .kit-markdown-editor__subtext {
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
  }

  .kit-markdown-editor__spoiler {
    border-radius: var(--kit-radius-sm);
    background: var(--kit-surface-sunken);
  }

  /* A token reads as a mention, in the accent, as KitDiscordPreview draws one. */
  .kit-markdown-editor__token {
    white-space: nowrap;
  }

  .kit-markdown-editor__token.is-mention {
    color: var(--kit-accent);
    font-weight: var(--kit-font-weight-strong);
  }

  .kit-markdown-editor__token[class~='ProseMirror-selectednode'] {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    border-radius: var(--kit-radius-sm);
  }

  .kit-markdown-editor__dot {
    width: 0.6em;
    height: 0.6em;
    margin-inline-end: var(--kit-space-2xs);
  }

  .kit-markdown-editor__emoji {
    width: 1.375em;
    height: 1.375em;
    vertical-align: bottom;
    object-fit: contain;
  }

  /* The placeholder, from TipTap's own, in the muted color, which holds AAA. */
  .kit-markdown-editor__text p.is-editor-empty:first-child::before {
    content: attr(data-placeholder);
    float: inline-start;
    height: 0;
    color: var(--kit-text-muted);
    pointer-events: none;
  }

  /* TipTap's base rules, which the kit carries so no \3c style> is added to the page. */
  .kit-markdown-editor__text [contenteditable='false'] {
    white-space: normal;
  }

  .kit-markdown-editor__text img[class~='ProseMirror-separator'] {
    display: inline;
    width: 0;
    height: 0;
    margin: 0;
    border: 0;
  }

  .kit-markdown-editor__text [class~='ProseMirror-gapcursor'] {
    display: none;
    position: absolute;
    pointer-events: none;
  }

  [class~='ProseMirror-hideselection'] *::selection {
    background: transparent;
  }

  [class~='ProseMirror-hideselection'] * {
    caret-color: transparent;
  }

  .kit-markdown-editor__suggestions {
    position: absolute;
    width: max-content;
    min-width: 12rem;
  }

  .kit-markdown-editor__suggestions .kit-option-list__item {
    padding-inline-start: var(--kit-space-sm);
  }

  .kit-markdown-editor__form {
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-sm);
  }

  .kit-markdown-editor__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kit-space-xs);
  }

  .kit-markdown-editor__count {
    align-self: flex-end;
    margin: 0;
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-variant-numeric: tabular-nums;
  }

  .kit-markdown-editor__count.is-over {
    color: var(--kit-danger);
    font-weight: var(--kit-font-weight-strong);
  }

  /* Read by a screen reader, never shown: the list and the count say it on screen. */
  .kit-markdown-editor__announcement {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
