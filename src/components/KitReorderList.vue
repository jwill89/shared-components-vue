<script setup lang="ts" generic="T extends object">
// A list a person puts in order, its model the rows in the order they stand. Each row moves three
// ways: by dragging its handle, which a finger holds without scrolling the page, by the arrow keys
// on the handle (Home and End take it to either end), and by an arrow button up and one down. What
// was pressed moves with its row and keeps the focus, so a second press goes on from the first,
// and each move is read out: the row's name, and its place among them ("Emma, 2 of 5"). A row
// being dragged is lifted and follows the pointer within the list, and the rows it passes slide
// aside to open the place it would take, so where it lands is where it is seen; carried to either
// edge of the list's frame and held there it keeps scrolling it, and Escape puts the row back. Rows
// that change while one is in hand wait until it is let go. A row's content is its
// name, or the `row` slot's.
//
// The arrows are off until they are asked for, by the switch at the list's top right, so a list
// that is dragged keeps its rows clear of them, and whoever can't drag has them in one press. A
// page keeps the choice with `v-model:arrows`, and one with several lists draws one switch of its
// own for them all (`hide-switch`). Shown, they stand one over the other by the row's handle, ahead
// of what the row shows, apart from any buttons of the row's own.
//
// With `layout="grid"` the rows are cards side by side, for pictures and other things told apart
// by sight: what a card shows, and its controls under it. It moves the same ways, but its arrow
// keys go across and up and down the grid, its buttons say earlier and later, a drag carries it
// anywhere in the grid, and a mouse picks it up by what it shows as well as by its handle. A finger
// takes the handle, so one on a picture still scrolls the page.
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef } from 'vue'
import KitButton from './KitButton.vue'
import KitGlyph from './KitGlyph.vue'
import type { KitGlyphName } from './KitGlyph.vue'
import KitIconButton from './KitIconButton.vue'
import KitSwitch from './KitSwitch.vue'
import { announce } from '../composables/useAnnouncer'
import { fieldOf, textOf } from './dataTable'
import { cardsAcross, inOrder, nearestPlace, placeWhile } from './grid'
import type { Place } from './grid'
import { filled } from './slots'

const props = withDefaults(
  defineProps<{
    /** What the list holds, which names it: "Pages, in the order they show". */
    label: string
    /** A row's own key: the name of its field, or what gives it. */
    rowKey: string | ((row: T) => string | number)
    /** A row's name, for its buttons and for what is read as it moves: its field, or what gives it. */
    rowLabel: string | ((row: T) => string)
    /** Rows one under another, or cards side by side. */
    layout?: 'list' | 'grid'
    disabled?: boolean
    /** Leaves out the switch that shows the arrows, for a page that draws one of its own. */
    hideSwitch?: boolean
    /** What the switch is called. */
    switchText?: string
    /** Words a row's Up button shows in place of its arrow. */
    upText?: string
    /** Words a row's Down button shows in place of its arrow. */
    downText?: string
    /** A row's Up button's whole name, given the row's. */
    upLabel?: (label: string) => string
    /** A row's Down button's whole name, given the row's. */
    downLabel?: (label: string) => string
    /** A row's handle's name, given the row's. */
    handleLabel?: (label: string) => string
    /** What is read once a row has moved, given its name, its place from 1, and the count. */
    placeText?: (label: string, place: number, count: number) => string
  }>(),
  {
    layout: 'list',
    disabled: false,
    hideSwitch: false,
    switchText: 'Arrow buttons',
    upText: undefined,
    downText: undefined,
    upLabel: undefined,
    downLabel: undefined,
    handleLabel: undefined,
    placeText: (label: string, place: number, count: number) =>
      `${label}, ${String(place)} of ${String(count)}`,
  },
)

const emit = defineEmits<{
  /** A row has moved, from one place to another, each counted from 0. */
  move: [row: T, from: number, to: number]
}>()

// The list takes the attributes and the class an app gives; the bar over it is the kit's.
defineOptions({ inheritAttrs: false })

const rows = defineModel<T[]>({ default: () => [] })
/** Whether each row shows its arrows. */
const arrows = defineModel<boolean>('arrows', { default: false })
const switchId = useId()
/** A list with one row, or none, has no order to change. */
const switched = computed(() => !props.hideSwitch && rows.value.length > 1)

defineSlots<{
  /** A row's content; its name by default. */
  row?: (props: { row: T; index: number }) => unknown
  /** The handle's icon; a grip by default. */
  'handle-icon'?: () => unknown
  /** Words beside the switch, over the list, such as how its rows move. */
  hint?: () => unknown
}>()

const grid = computed(() => props.layout === 'grid')

/** What a row's controls are named, in the page's words or the kit's for the layout. */
const names = computed(() => ({
  up:
    props.upLabel ??
    ((label: string) => (grid.value ? `Move ${label} earlier` : `Move ${label} up`)),
  down:
    props.downLabel ??
    ((label: string) => (grid.value ? `Move ${label} later` : `Move ${label} down`)),
  handle:
    props.handleLabel ??
    ((label: string) =>
      `Move ${label}: drag, or press the ${grid.value ? '' : 'up and down '}arrow keys`),
}))

function keyOf(row: T): string | number {
  if (typeof props.rowKey === 'function') {
    return props.rowKey(row)
  }
  const key = fieldOf(row, props.rowKey)
  return typeof key === 'number' ? key : textOf(key)
}

function nameOf(row: T): string {
  return typeof props.rowLabel === 'function'
    ? props.rowLabel(row)
    : textOf(fieldOf(row, props.rowLabel))
}

const list = useTemplateRef<HTMLOListElement>('list')

/** The rows as they stood when one was picked up, drawn until it is let go. */
const lifted = shallowRef<T[]>()
const shown = computed(() => lifted.value ?? rows.value)

/**
 * Moves the row at `from` to `to` among `drawn`, the rest closing up around it, and says where it
 * went. Rows that came or went since they were drawn keep to what they are now.
 */
function place(drawn: readonly T[], from: number, to: number): void {
  const moved = drawn[from]
  if (!moved || from === to) {
    return
  }
  const keys = drawn.map(keyOf)
  const key = keyOf(moved)
  keys.splice(to, 0, ...keys.splice(from, 1))
  const was = rows.value.findIndex((row) => keyOf(row) === key)
  const row = rows.value[was]
  if (!row) {
    return
  }
  const next = inOrder(rows.value, keys, keyOf)
  const now = next.indexOf(row)
  // Named before it moves: a page may name a row by its place ("the cover").
  const name = nameOf(row)
  rows.value = next
  emit('move', row, was, now)
  announce(props.placeText(name, now + 1, next.length), 'polite')
}

type Control = 'handle' | 'up' | 'down'

/** A row's own control, never one of a list nested in what the row shows. */
function own(row: Element | undefined, which: string): HTMLElement | null | undefined {
  return row?.querySelector<HTMLElement>(
    `:scope > ${which}, :scope > .kit-reorder-list__moves > ${which}`,
  )
}

/** A move by a button or a key, the focus following what was pressed to the row's new place. */
async function step(from: number, to: number, control: Control): Promise<void> {
  if (props.disabled || drag.value || to < 0 || to >= rows.value.length || to === from) {
    return
  }
  place(rows.value, from, to)
  await nextTick()
  const row = list.value?.children[to]
  ;(
    own(row, `[data-move="${control}"]:not(:disabled)`) ?? own(row, '[data-move="handle"]')
  )?.focus()
}

/**
 * Where each arrow key takes a card of the grid. Down from the line above a short last one, where
 * no card is under it, takes it last.
 */
function acrossGrid(index: number): Record<string, number> {
  const places = placesOf()
  const across = cardsAcross(places)
  const below = index + across
  const end = places.length - 1
  const lastLine = Math.floor(index / across) === Math.floor(end / across)
  return {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    ArrowUp: index - across,
    ArrowDown: below > end && !lastLine ? end : below,
  }
}

function onHandleKey(event: KeyboardEvent, index: number): void {
  const end = rows.value.length - 1
  const to = {
    ...(grid.value ? acrossGrid(index) : { ArrowUp: index - 1, ArrowDown: index + 1 }),
    Home: 0,
    End: end,
  }[event.key]
  if (to === undefined) {
    return
  }
  event.preventDefault()
  void step(index, to, 'handle')
}

/**
 * The row in hand: where it started and where it would land, how far it has been carried, and
 * where the pointer is, and what was measured as it was picked up, in the page as it then stood:
 * where the pointer was, where every row and the list stood, and how far the frame had scrolled.
 */
interface Drag {
  from: number
  to: number
  across: number
  down: number
  x: number
  y: number
  startX: number
  startY: number
  places: Place[]
  room: Place
  frame: Element
  scrolled: number
}
const drag = ref<Drag>()

/** The nearest frame that scrolls the list, or the page. */
function frameOf(element: Element): Element {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if ((overflowY === 'auto' || overflowY === 'scroll') && at.scrollHeight > at.clientHeight) {
      return at
    }
  }
  return document.scrollingElement ?? document.documentElement
}

/** Where every row stands now. */
function placesOf(): Place[] {
  return list.value ? [...list.value.children].map((row) => row.getBoundingClientRect()) : []
}

/** Picks the row at `index` up, the pointer having pressed it at `start`. */
function pickUp(event: PointerEvent, index: number, start: { x: number; y: number }): void {
  if (!list.value) {
    return
  }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  const frame = frameOf(list.value)
  lifted.value = rows.value
  drag.value = {
    from: index,
    to: index,
    across: 0,
    down: 0,
    x: event.clientX,
    y: event.clientY,
    startX: start.x,
    startY: start.y,
    places: placesOf(),
    room: list.value.getBoundingClientRect(),
    frame,
    scrolled: frame.scrollTop,
  }
  window.addEventListener('keydown', onEscape, true)
  scrolling = requestAnimationFrame(scrollAtEdge)
}

/** Lets go of the row in hand, wherever it is, and says where it was. */
function letGo(): Drag | undefined {
  const held = drag.value
  drag.value = undefined
  lifted.value = undefined
  pressed = undefined
  cancelAnimationFrame(scrolling)
  window.removeEventListener('keydown', onEscape, true)
  return held
}
onBeforeUnmount(letGo)

/** Escape puts the row back, wherever focus is, and does nothing else: a dialog stays open. */
function onEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    letGo()
  }
}

function grab(event: PointerEvent, index: number): void {
  if (props.disabled || (event.pointerType === 'mouse' && event.button !== 0)) {
    return
  }
  pickUp(event, index, { x: event.clientX, y: event.clientY })
}

/** How far a mouse goes before a press on a card is a drag, so a click never lifts one, in px. */
const SLACK = 5
/** What a card may hold that a press is for. */
const CONTROLS = 'a, button, input, select, textarea, label, summary, [contenteditable], [tabindex]'

/** A mouse's press on what a card shows, which picks it up once it moves. */
let pressed: { index: number; x: number; y: number } | undefined

function press(event: PointerEvent, index: number): void {
  const target = event.target as Element
  const control = target.closest(CONTROLS)
  pressed =
    grid.value &&
    !props.disabled &&
    event.pointerType === 'mouse' &&
    event.button === 0 &&
    !(control && list.value?.contains(control)) &&
    target.closest('.kit-reorder-list') === list.value
      ? { index, x: event.clientX, y: event.clientY }
      : undefined
}

function pull(event: PointerEvent): void {
  if (pressed && !drag.value) {
    if ((event.buttons & 1) === 0) {
      // Let go somewhere else, off the card.
      pressed = undefined
    } else if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) >= SLACK) {
      pickUp(event, pressed.index, pressed)
    }
  }
  carry(event)
}

/** How near either edge of its frame a row in hand scrolls it, in px. */
const EDGE = 48
/** How far a frame scrolls each time the browser draws, held at its very edge, in px. */
const FASTEST = 16
/** The next look at whether the row in hand is held at an edge. */
let scrolling = 0

/**
 * Scrolls the frame for as long as the row is held near an edge it was carried toward, faster the
 * nearer. A row picked up there is left alone until it moves that way.
 */
function scrollAtEdge(): void {
  const held = drag.value
  if (!held) {
    return
  }
  const { frame, y, startY } = held
  const page = frame === document.scrollingElement || frame === document.documentElement
  const box = page ? undefined : frame.getBoundingClientRect()
  const above = (box?.top ?? 0) + EDGE - y
  const below = y - ((box?.bottom ?? window.innerHeight) - EDGE)
  const into = above > 0 && y < startY ? -above : below > 0 && y > startY ? below : 0
  if (into !== 0) {
    // At least a pixel, since a browser may drop a part of one.
    const by = Math.ceil((Math.min(Math.abs(into), EDGE) / EDGE) * FASTEST)
    frame.scrollBy({ top: Math.sign(into) * by, behavior: 'instant' })
    follow()
  }
  scrolling = requestAnimationFrame(scrollAtEdge)
}

function within(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

function carry(event: PointerEvent): void {
  if (drag.value) {
    drag.value.x = event.clientX
    drag.value.y = event.clientY
    follow()
  }
}

/** Draws the row in hand where the pointer is, and finds where it would land. */
function follow(): void {
  const held = drag.value
  const own = held?.places[held.from]
  if (!held || !own) {
    return
  }
  // Carried as far as the pointer has moved, and the frame scrolled, within the list. In a grid
  // it lands in the place its middle is nearest. In a list, going up, it lands before each row whose middle its top has passed; going down, after each row whose
  // middle its bottom has passed, so held against either end of the list it lands there.
  const scrolled = held.frame.scrollTop - held.scrolled
  const { room } = held
  held.down = within(
    held.y - held.startY + scrolled,
    room.top - own.top,
    room.top + room.height - own.top - own.height,
  )
  if (grid.value) {
    held.across = within(
      held.x - held.startX,
      room.left - own.left,
      room.left + room.width - own.left - own.width,
    )
    held.to = nearestPlace(
      held.places,
      own.left + own.width / 2 + held.across,
      own.top + own.height / 2 + held.down,
    )
  } else {
    const heldTop = own.top + held.down
    const heldBottom = heldTop + own.height
    const middles = held.places.map((row) => row.top + row.height / 2)
    const passedAbove = middles.slice(0, held.from).filter((middle) => heldTop < middle).length
    const passedBelow = middles.slice(held.from + 1).filter((middle) => heldBottom > middle).length
    held.to = held.from - passedAbove + passedBelow
  }
}

function drop(): void {
  const drawn = shown.value
  const held = letGo()
  if (held) {
    place(drawn, held.from, held.to)
  }
}

/**
 * Where a row is drawn while one is in hand: the held row where it has been carried, and each row
 * between where it was and where it would land moved aside to make the room: by the held row's
 * height in a list, and into the next place or the one before in a grid.
 */
function shiftOf(index: number): Record<string, string> | undefined {
  const held = drag.value
  if (!held) {
    return undefined
  }
  if (grid.value) {
    const own = held.places[index]
    const over = held.places[placeWhile(index, held.from, held.to)]
    const [across, down] =
      index === held.from || !own || !over
        ? [held.across, held.down]
        : [over.left - own.left, over.top - own.top]
    return { transform: `translate(${String(across)}px, ${String(down)}px)` }
  }
  const height = held.places[held.from]?.height ?? 0
  let by = 0
  if (index === held.from) {
    by = held.down
  } else if (held.from < index && index <= held.to) {
    by = -height
  } else if (held.to <= index && index < held.from) {
    by = height
  }
  return { transform: `translateY(${String(by)}px)` }
}

/** One of a row's two arrow buttons: what it is named and shows, and where it takes the row. */
interface Move {
  control: 'up' | 'down'
  name: string
  text: string | undefined
  glyph: KitGlyphName
  to: number
  /** Whether the row is already at this end of the list. */
  end: boolean
}

function movesOf(row: T, index: number): Move[] {
  const name = nameOf(row)
  return [
    {
      control: 'up',
      name: names.value.up(name),
      text: props.upText,
      glyph: grid.value ? 'previous' : 'up',
      to: index - 1,
      end: index === 0,
    },
    {
      control: 'down',
      name: names.value.down(name),
      text: props.downText,
      glyph: grid.value ? 'next' : 'down',
      to: index + 1,
      end: index === shown.value.length - 1,
    },
  ]
}
</script>

<template>
  <div class="kit-reorder-list__frame">
    <div v-if="switched || filled($slots.hint)" class="kit-reorder-list__bar">
      <div v-if="filled($slots.hint)" class="kit-reorder-list__hint"><slot name="hint" /></div>
      <div v-if="switched" class="kit-reorder-list__switch">
        <label :for="switchId">{{ switchText }}</label>
        <KitSwitch :id="switchId" v-model="arrows" />
      </div>
    </div>
    <ol
      ref="list"
      v-bind="$attrs"
      class="kit-reorder-list"
      :class="{ 'kit-reorder-list--moving': drag, 'kit-reorder-list--grid': grid }"
      :aria-label="label"
    >
      <li
        v-for="(row, index) in shown"
        :key="keyOf(row)"
        class="kit-reorder-list__row"
        :class="{ 'kit-reorder-list__row--held': drag?.from === index }"
        :style="shiftOf(index)"
      >
        <!-- A card shows what it is over its controls, and is read and tabbed through in that order. -->
        <span
          v-if="grid"
          class="kit-reorder-list__content"
          @pointerdown="press($event, index)"
          @pointermove="pull"
          @pointerup="drop"
          @pointercancel="letGo"
          @dragstart.prevent
        >
          <slot name="row" :row="row" :index="index">{{ nameOf(row) }}</slot>
        </span>
        <button
          type="button"
          class="kit-reorder-list__handle"
          data-move="handle"
          :aria-label="names.handle(nameOf(row))"
          :title="names.handle(nameOf(row))"
          :disabled="disabled"
          @pointerdown="grab($event, index)"
          @pointermove="carry"
          @pointerup="drop"
          @pointercancel="letGo"
          @keydown="onHandleKey($event, index)"
        >
          <slot name="handle-icon"><KitGlyph name="grip" /></slot>
        </button>
        <span v-if="arrows" class="kit-reorder-list__moves">
          <template v-for="move in movesOf(row, index)" :key="move.control">
            <KitButton
              v-if="move.text"
              size="small"
              :data-move="move.control"
              :aria-label="move.name"
              :disabled="disabled || move.end"
              @click="step(index, move.to, move.control)"
            >
              {{ move.text }}
            </KitButton>
            <KitIconButton
              v-else
              size="small"
              :data-move="move.control"
              :label="move.name"
              :disabled="disabled || move.end"
              @click="step(index, move.to, move.control)"
            >
              <KitGlyph :name="move.glyph" />
            </KitIconButton>
          </template>
        </span>
        <span v-if="!grid" class="kit-reorder-list__content">
          <slot name="row" :row="row" :index="index">{{ nameOf(row) }}</slot>
        </span>
      </li>
    </ol>
  </div>
</template>

<style>
@layer kit {
  /* What the list says of itself at the start, and its switch at the end. */
  .kit-reorder-list__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--kit-space-md);
    min-height: var(--kit-control-height);
  }

  .kit-reorder-list__hint {
    flex: 1 1 12rem;
    min-width: 0;
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
  }

  .kit-reorder-list__switch {
    display: flex;
    align-items: center;
    gap: var(--kit-space-xs);
    margin-inline-start: auto;
    font-size: var(--kit-text-size-sm);
  }

  .kit-reorder-list {
    margin: 0;
    padding: 0;
    border-bottom: var(--kit-control-border-width) solid var(--kit-hairline);
    list-style: none;
  }

  /* A row too narrow for its words beside its handle and arrows puts the words on a line of their
     own under them, rather than squeeze the words. */
  .kit-reorder-list__row {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    min-height: var(--kit-control-height);
    border-top: var(--kit-control-border-width) solid var(--kit-hairline);
  }

  .kit-reorder-list__content {
    flex: 1 1 9rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* One arrow over the other, each a target's size and drawn smaller within it, by the handle, so
     the three read as one control. */
  .kit-reorder-list__moves {
    display: flex;
    flex: none;
    flex-direction: column;
    margin-inline-end: var(--kit-space-xs);
  }

  /* Cards side by side, as many as fit, each at least as wide as its three controls. An app sets
     its own columns with a class on the list. */
  .kit-reorder-list--grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(10rem, 100%), 1fr));
    gap: var(--kit-space-md);
    border-bottom: 0;
  }

  .kit-reorder-list--grid > .kit-reorder-list__row {
    display: grid;
    grid-template: 1fr auto / auto 1fr;
    gap: var(--kit-space-xs);
    min-width: 0;
    border-top: 0;
  }

  .kit-reorder-list--grid > .kit-reorder-list__row > .kit-reorder-list__content {
    grid-column: 1 / -1;
    cursor: grab;
    user-select: none;
  }

  .kit-reorder-list--grid > .kit-reorder-list__row > .kit-reorder-list__moves {
    flex-direction: row;
    margin-inline: auto 0;
  }

  /* The handle takes the touch for itself: a finger on it drags the row and doesn't scroll. */
  .kit-reorder-list__handle {
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--kit-control-height);
    height: var(--kit-control-height);
    padding: 0;
    border: 0;
    border-radius: var(--kit-radius-md);
    background: transparent;
    color: var(--kit-text-muted);
    cursor: grab;
    touch-action: none;
  }

  .kit-reorder-list__handle:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: calc(-1 * var(--kit-focus-ring-width));
  }

  .kit-reorder-list__handle:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  /* While a row is in hand, the others slide aside to make its room; once it is let go, each is
     drawn where it now stands, with nothing left to slide. Nothing is picked up as text. */
  .kit-reorder-list--moving {
    user-select: none;
  }

  .kit-reorder-list--moving .kit-reorder-list__row {
    transition: transform var(--kit-duration-quick) ease-out;
  }

  /* The row in hand is lifted over the others, on a surface and a shadow of its own, and follows
     the pointer without lag; its handle takes the accent. */
  .kit-reorder-list--moving .kit-reorder-list__row--held {
    z-index: 1;
    border-radius: var(--kit-radius-md);
    background: var(--kit-surface-raised);
    box-shadow: var(--kit-shadow-overlay);
    transition: none;
  }

  .kit-reorder-list__row--held .kit-reorder-list__handle {
    color: var(--kit-accent);
    cursor: grabbing;
  }

  /* A handle under the pointer is washed as a plain button is. */
  .kit-reorder-list__handle:hover:not(:disabled) {
    background: color-mix(in srgb, var(--kit-text) 6%, transparent);
    color: var(--kit-text);
  }

  @media (prefers-reduced-motion: reduce) {
    .kit-reorder-list--moving .kit-reorder-list__row {
      transition: none;
    }
  }
}
</style>
