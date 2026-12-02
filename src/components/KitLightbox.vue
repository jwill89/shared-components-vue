<script setup lang="ts">
// Images shown one at a time, as large as the screen allows, over the page: a modal that holds
// focus, locks the page behind it, closes on Escape or a press beside the image, and gives focus
// back to what opened it. Open it with `v-model:open`, at the image `v-model:index` names; it is
// named by the image's own description. With several images, the arrow keys and the Previous and
// Next buttons move through them, going round at either end, and each is read out as it shows.
// "Full size" shows an image at its own size, to scroll round. A bar below holds the caption, the
// image's place among the rest and a link to its original, on the raised surface, so its words
// keep their contrast whatever the image is. Icons come from the slots, the kit's own by default.
//
// On a touch screen a swipe across the image moves to the next or the previous, and a pinch zooms
// the image itself, up to four times its fitted size, about the point between the fingers, where
// the browser would zoom the whole page, bar and all. A zoomed image pans under one finger (or the
// mouse) and swipes to no other until it is back at its fitted size; a double tap (or click) on
// the image zooms in there and back out, and a trackpad's pinch, which a browser sends as a wheel
// turned with Ctrl held, zooms as a pinch does. Full size stays the way in by a button and the
// keys, as WCAG 2.5.1 asks beside a pinch. At full size the image pans by dragging it, as well as
// by scrolling and by the arrow keys; a drag is never taken for the press beside the image that
// closes the viewer. An image may be drawn upside down (`turned`), as a reversed card is, and may
// name a `fallback` file to show when its own fails to load. The `actions` slot, given the image
// on screen and its place, puts the app's own buttons in the bar, such as Report. A page that
// opens the viewer from anywhere, without a component of its own, calls `openLightbox()`, which a
// KitLightboxHost at the app's root answers.
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { announce } from '../composables/useAnnouncer'
import KitAnnouncer from './KitAnnouncer.vue'
import KitButton from './KitButton.vue'
import KitGlyph from './KitGlyph.vue'
import KitIconButton from './KitIconButton.vue'
import type { KitLightboxImage } from './lightbox'

const props = withDefaults(
  defineProps<{
    images: KitLightboxImage[]
    closeLabel?: string
    previousLabel?: string
    nextLabel?: string
    fullSizeLabel?: string
    originalLabel?: string
  }>(),
  {
    closeLabel: 'Close',
    previousLabel: 'Previous image',
    nextLabel: 'Next image',
    fullSizeLabel: 'Full size',
    originalLabel: 'Open the original in a new tab',
  },
)

const open = defineModel<boolean>('open', { default: false })
const index = defineModel<number>('index', { default: 0 })

defineSlots<{
  /** The app's own buttons in the bar, given the image on screen and its place among the rest. */
  actions?: (props: { image: KitLightboxImage; index: number }) => unknown
  'close-icon'?: () => unknown
  'previous-icon'?: () => unknown
  'next-icon'?: () => unknown
  'original-icon'?: () => unknown
}>()

const fullSize = ref(false)
const close = useTemplateRef<{ $el: HTMLElement }>('close')
const stage = useTemplateRef<HTMLElement>('stage')
const image = useTemplateRef<HTMLImageElement>('image')

const count = computed(() => props.images.length)
const shown = computed(() => Math.min(Math.max(index.value, 0), Math.max(count.value - 1, 0)))
const current = computed(() => props.images[shown.value])
const place = computed(() => `${String(shown.value + 1)} of ${String(count.value)}`)

// The images whose own file failed to load while the viewer is open, by `src`: each shows its
// fallback from then on, so moving back to one doesn't try the missing file again.
const failed = reactive(new Set<string>())

/** The files the picture draws: the image's own, or its fallback once they failed to load. */
const files = computed(() => {
  const now = current.value
  if (!now) {
    return undefined
  }
  return now.fallback !== undefined && failed.has(now.src)
    ? { src: now.fallback, sources: [] }
    : { src: now.src, sources: now.sources ?? [] }
})

function onImageError(): void {
  const now = current.value
  if (now?.fallback !== undefined) {
    failed.add(now.src)
  }
}

// How far a pinch may zoom, and where a double tap zooms to, as times the image's fitted size.
const MOST_ZOOM = 4
const TAP_ZOOM = 2.5

const zoom = ref(1)
const pan = reactive({ x: 0, y: 0 })
// Whether a double tap's zoom is under way, which eases in unless motion is reduced; a pinch
// follows the fingers with none.
const gliding = ref(false)
const zoomed = computed(() => zoom.value > 1)
const imageStyle = computed(() =>
  zoomed.value
    ? { translate: `${String(pan.x)}px ${String(pan.y)}px`, scale: String(zoom.value) }
    : undefined,
)

function unzoom(): void {
  zoom.value = 1
  pan.x = 0
  pan.y = 0
}

// Each image starts at its fitted size, however the page moved to it.
watch(shown, unzoom)

/** Keeps a zoomed image from being dragged further than its own edges reach. */
function holdInside(): void {
  const el = image.value
  const [width, height] = el ? [el.offsetWidth, el.offsetHeight] : [0, 0]
  const [x, y] = [((zoom.value - 1) * width) / 2, ((zoom.value - 1) * height) / 2]
  pan.x = Math.min(x, Math.max(-x, pan.x))
  pan.y = Math.min(y, Math.max(-y, pan.y))
}

/**
 * Zooms the image to `next` times its fitted size, keeping the point of it under (x, y) where it
 * is. The image's center is read from its layout, which its zoom doesn't move, so a move read
 * before the last one is drawn still lands where the finger is.
 */
function zoomAt(next: number, x: number, y: number): void {
  const el = image.value
  if (!el) {
    return
  }
  const to = Math.min(MOST_ZOOM, Math.max(1, next))
  const box = stage.value?.getBoundingClientRect()
  const dx = x - ((box?.left ?? 0) + el.offsetLeft + el.offsetWidth / 2)
  const dy = y - ((box?.top ?? 0) + el.offsetTop + el.offsetHeight / 2)
  const ratio = to / zoom.value
  pan.x = dx - ratio * (dx - pan.x)
  pan.y = dy - ratio * (dy - pan.y)
  zoom.value = to
  if (to === 1) {
    unzoom()
  } else {
    holdInside()
  }
}

/** A double tap or click zooms in at the point, or back out if the image is zoomed. */
function zoomOrBack(x: number, y: number): void {
  gliding.value = true
  if (zoomed.value) {
    unzoom()
  } else {
    zoomAt(TAP_ZOOM, x, y)
  }
}

function toggleFullSize(): void {
  fullSize.value = !fullSize.value
  unzoom()
}

// Read out from the new place itself: where the page holds the index, the model still gives the
// old one until the page has passed the new one back.
function move(step: number): void {
  const next = (shown.value + step + count.value) % count.value
  index.value = next
  fullSize.value = false
  const upcoming = props.images[next]
  if (upcoming) {
    announce(`${upcoming.alt}, ${String(next + 1)} of ${String(count.value)}`, 'polite')
  }
}

// At its own size, an image scrolls under the arrow keys, so they move through the images only
// while it fits the screen.
function onKeydown(event: KeyboardEvent): void {
  if (count.value < 2 || fullSize.value) {
    return
  }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    move(event.key === 'ArrowLeft' ? -1 : 1)
  }
}

// How far a swipe goes, in pixels, before it moves to another image, and how far any press
// may wander before it is a drag rather than a press.
const SWIPE = 48
const WANDER = 4
// How far a tap may wander and still be a tap, and how soon and how near the second of a double
// tap comes after the first.
const TAP_WANDER = 10
const DOUBLE_TAP_MS = 300
const DOUBLE_TAP_REACH = 30

interface Point {
  x: number
  y: number
}

// Where the press under way began, and what it is doing: a swipe, the scroll of an image at full
// size, or the drag of a zoomed one.
let pressFrom: Point | undefined
let swipeFrom: Point | undefined
let scrollFrom: (Point & { left: number; top: number }) | undefined
let dragFrom: (Point & { panX: number; panY: number }) | undefined
// Whether the press under way has moved, so the click it ends in closes nothing, and whether it
// began on the image, where two in quick succession zoom. A double click is found from the
// presses too, never from `dblclick`, which a browser also fires after a double tap and would
// zoom the image straight back.
let dragged = false
let pressOnImage = false
// The fingers on the stage, by pointer; with two, a pinch, which holds the distance and zoom it
// began at and where the point between the fingers last was.
const touches = new Map<number, Point>()
let pinch: { distance: number; zoom: number; middle: Point } | undefined
// Whether the touch under way pinched, so the finger left after it neither swipes nor taps.
let pinched = false
let lastTap: (Point & { at: number }) | undefined

watch(open, () => {
  fullSize.value = false
  failed.clear()
  touches.clear()
  pinch = undefined
  unzoom()
})

function startPinch(): void {
  const [a, b] = [...touches.values()]
  if (!a || !b) {
    return
  }
  pinch = {
    distance: Math.hypot(b.x - a.x, b.y - a.y) || 1,
    zoom: zoom.value,
    middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  }
  pinched = true
  dragged = true
  gliding.value = false
  swipeFrom = undefined
  dragFrom = undefined
}

function onPointerDown(event: PointerEvent): void {
  const mouse = event.pointerType === 'mouse'
  if (mouse && event.button !== 0) {
    return
  }
  const at = { x: event.clientX, y: event.clientY }
  const target = event.currentTarget as HTMLElement
  gliding.value = false
  if (fullSize.value) {
    // At its own size, a touch scrolls the image as the browser does; the mouse drags it.
    dragged = false
    if (mouse) {
      scrollFrom = { ...at, left: target.scrollLeft, top: target.scrollTop }
    }
    return
  }
  if (!mouse) {
    if (event.isPrimary) {
      touches.clear()
    }
    touches.set(event.pointerId, at)
    if (touches.size === 2) {
      startPinch()
    }
    if (touches.size > 1) {
      return
    }
  }
  dragged = false
  pinched = false
  pressFrom = at
  pressOnImage = event.target === image.value
  if (zoomed.value) {
    dragFrom = { ...at, panX: pan.x, panY: pan.y }
  } else if (!mouse && count.value > 1) {
    swipeFrom = at
  }
}

function onPointerMove(event: PointerEvent): void {
  const at = { x: event.clientX, y: event.clientY }
  if (touches.has(event.pointerId)) {
    touches.set(event.pointerId, at)
  }
  const [a, b] = [...touches.values()]
  if (pinch && a && b) {
    // The point between the fingers carries the image with it, and their distance zooms it.
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    pan.x += middle.x - pinch.middle.x
    pan.y += middle.y - pinch.middle.y
    pinch.middle = middle
    zoomAt((pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / pinch.distance, middle.x, middle.y)
    return
  }
  const from = scrollFrom ?? dragFrom ?? swipeFrom
  if (!from) {
    return
  }
  const target = event.currentTarget as HTMLElement
  const [dx, dy] = [at.x - from.x, at.y - from.y]
  if (!dragged && Math.hypot(dx, dy) > WANDER) {
    dragged = true
    // Held from the first move, not the press: a press held from its start ends in a click on
    // the stage, which would close the viewer.
    if (event.pointerType === 'mouse') {
      target.setPointerCapture(event.pointerId)
    }
  }
  if (scrollFrom) {
    target.scrollLeft = scrollFrom.left - dx
    target.scrollTop = scrollFrom.top - dy
  } else if (dragFrom) {
    pan.x = dragFrom.panX + dx
    pan.y = dragFrom.panY + dy
    holdInside()
  }
}

/** A tap or a click on the image: the second of two close together zooms. */
function tapped(event: PointerEvent): void {
  const at = { x: event.clientX, y: event.clientY }
  if (
    lastTap &&
    event.timeStamp - lastTap.at < DOUBLE_TAP_MS &&
    Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < DOUBLE_TAP_REACH
  ) {
    lastTap = undefined
    zoomOrBack(at.x, at.y)
  } else {
    lastTap = { ...at, at: event.timeStamp }
  }
}

function onPointerUp(event: PointerEvent): void {
  touches.delete(event.pointerId)
  if (pinch) {
    if (touches.size >= 2) {
      // A third finger was down: the pinch goes on from where the two left are.
      startPinch()
    } else {
      pinch = undefined
      // A pinch let go a hair above the fitted size settles on it.
      if (zoom.value < 1.05) {
        unzoom()
      }
    }
    if (touches.size > 0) {
      return
    }
  }
  if (swipeFrom && !pinched) {
    const [dx, dy] = [event.clientX - swipeFrom.x, event.clientY - swipeFrom.y]
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(dy)) {
      dragged = true
      move(dx < 0 ? 1 : -1)
    }
  }
  if (
    event.type === 'pointerup' &&
    !pinched &&
    pressFrom &&
    pressOnImage &&
    Math.hypot(event.clientX - pressFrom.x, event.clientY - pressFrom.y) < TAP_WANDER
  ) {
    tapped(event)
  }
  pressFrom = undefined
  pressOnImage = false
  swipeFrom = undefined
  scrollFrom = undefined
  dragFrom = undefined
}

/** A trackpad's pinch comes as a wheel turned with Ctrl held, as does Ctrl and a mouse's wheel. */
function onWheel(event: WheelEvent): void {
  if (!event.ctrlKey || fullSize.value) {
    return
  }
  event.preventDefault()
  gliding.value = false
  const turn = Math.min(50, Math.max(-50, event.deltaY))
  zoomAt(zoom.value * Math.exp(-turn / 100), event.clientX, event.clientY)
}

/** A press beside the image closes the viewer, unless it was a drag or a swipe. */
function pressedBeside(): void {
  if (!dragged) {
    open.value = false
  }
  dragged = false
}

/** It opens on Close, the way out, rather than on Previous, the first thing it holds. */
function onOpenAutoFocus(event: Event): void {
  event.preventDefault()
  close.value?.$el.focus()
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="kit-lightbox__overlay" />
      <DialogContent
        class="kit-lightbox"
        aria-modal="true"
        v-bind="{ 'aria-describedby': undefined }"
        @keydown="onKeydown"
        @open-auto-focus="onOpenAutoFocus"
      >
        <DialogTitle class="kit-lightbox__title">{{ current?.alt }}</DialogTitle>
        <!-- A press beside the image is the pointer's way out, as Escape is the keyboard's. -->
        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -- the pointer's Escape -->
        <div
          ref="stage"
          class="kit-lightbox__stage"
          :class="{
            'kit-lightbox__stage--full-size': fullSize,
            'kit-lightbox__stage--zoomed': zoomed,
          }"
          :tabindex="fullSize ? 0 : undefined"
          :role="fullSize ? 'group' : undefined"
          :aria-label="fullSize ? current?.alt : undefined"
          @click.self="pressedBeside"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @wheel="onWheel"
        >
          <!-- Keyed by the file too, so a fallback is drawn afresh, without the sources that failed. -->
          <picture
            v-if="current && files"
            :key="`${String(shown)} ${files.src}`"
            class="kit-lightbox__picture"
          >
            <source
              v-for="source in files.sources"
              :key="source.srcset"
              :srcset="source.srcset"
              :type="source.type"
            />
            <img
              ref="image"
              class="kit-lightbox__image"
              :class="{
                'kit-lightbox__image--turned': current.turned,
                'kit-lightbox__image--gliding': gliding,
              }"
              :style="imageStyle"
              :src="files.src"
              :alt="current.alt"
              draggable="false"
              @error="onImageError"
              @transitionend="gliding = false"
            />
          </picture>
          <template v-if="count > 1">
            <KitIconButton
              class="kit-lightbox__step kit-lightbox__step--previous"
              :label="previousLabel"
              variant="secondary"
              @click="move(-1)"
            >
              <slot name="previous-icon"><KitGlyph name="previous" /></slot>
            </KitIconButton>
            <KitIconButton
              class="kit-lightbox__step kit-lightbox__step--next"
              :label="nextLabel"
              variant="secondary"
              @click="move(1)"
            >
              <slot name="next-icon"><KitGlyph name="next" /></slot>
            </KitIconButton>
          </template>
        </div>
        <div class="kit-lightbox__bar">
          <p class="kit-lightbox__caption">
            <span v-if="current?.caption">{{ current.caption }}</span>
            <span v-if="count > 1" class="kit-lightbox__place">{{ place }}</span>
          </p>
          <div class="kit-lightbox__actions">
            <slot v-if="current" name="actions" :image="current" :index="shown" />
            <KitButton
              v-if="current?.href"
              :href="current.href"
              variant="quiet"
              target="_blank"
              rel="noopener"
            >
              <template #icon><slot name="original-icon" /></template>
              {{ originalLabel }}
            </KitButton>
            <KitButton variant="plain" :aria-pressed="fullSize" @click="toggleFullSize">
              {{ fullSizeLabel }}
            </KitButton>
            <KitButton ref="close" variant="plain" @click="open = false">
              <template #icon
                ><slot name="close-icon"><KitGlyph name="cross" /></slot
              ></template>
              {{ closeLabel }}
            </KitButton>
          </div>
        </div>
        <!-- While it is open, a move is read out from here: some screen readers hear no live
             region outside an aria-modal dialog. -->
        <KitAnnouncer />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
@layer kit {
  .kit-lightbox__overlay {
    position: fixed;
    inset: 0;
    z-index: var(--kit-layer-dialog);
    background: var(--kit-scrim);
  }

  /* The whole screen: the image over the scrim, and the bar along the bottom. */
  .kit-lightbox {
    box-sizing: border-box;
    position: fixed;
    inset: 0;
    z-index: var(--kit-layer-dialog);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
  }

  .kit-lightbox:focus {
    outline: none;
  }

  .kit-lightbox__title {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* One cell the size of the stage, so an image that fits is held to it. It takes every touch
     itself: a pinch zooms the image, not the page, and a swipe moves to another. */
  .kit-lightbox__stage {
    box-sizing: border-box;
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    min-height: 0;
    padding: var(--kit-space-md);
    overflow: hidden;
    touch-action: none;
  }

  .kit-lightbox__stage--full-size {
    place-items: start;
    overflow: auto;
    cursor: grab;
    touch-action: auto;
  }

  .kit-lightbox__stage--full-size:active {
    cursor: grabbing;
  }

  .kit-lightbox__stage--full-size:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: calc(-1 * var(--kit-focus-ring-width));
  }

  .kit-lightbox__picture {
    display: contents;
  }

  .kit-lightbox__image {
    display: block;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

  .kit-lightbox__stage--full-size .kit-lightbox__image {
    max-width: none;
    max-height: none;
  }

  .kit-lightbox__stage--zoomed .kit-lightbox__image {
    cursor: grab;
  }

  .kit-lightbox__stage--zoomed .kit-lightbox__image:active {
    cursor: grabbing;
  }

  .kit-lightbox__image--turned {
    rotate: 180deg;
  }

  .kit-lightbox__image--gliding {
    transition:
      scale var(--kit-duration-quick) ease-out,
      translate var(--kit-duration-quick) ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .kit-lightbox__image--gliding {
      transition: none;
    }
  }

  .kit-lightbox__step {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
  }

  .kit-lightbox__step--previous {
    left: var(--kit-space-md);
  }

  .kit-lightbox__step--next {
    right: var(--kit-space-md);
  }

  .kit-lightbox__bar {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--kit-space-xs) var(--kit-space-md);
    padding: var(--kit-space-xs) var(--kit-space-md);
    border-top: var(--kit-control-border-width) solid var(--kit-hairline);
    background: var(--kit-surface-raised);
    color: var(--kit-text);
  }

  .kit-lightbox__caption {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kit-space-2xs) var(--kit-space-sm);
    max-width: var(--kit-measure-prose);
    margin: 0;
  }

  .kit-lightbox__place {
    color: var(--kit-text-muted);
  }

  .kit-lightbox__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kit-space-xs);
    margin-inline-start: auto;
  }
}
</style>
