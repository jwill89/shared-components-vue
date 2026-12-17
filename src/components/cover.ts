// What keeps the control with focus in sight past what the kit floats over a page: a save bar,
// held at the foot of the box it scrolls in, and the toasts, fixed at an edge of the screen. A
// person moving by keyboard has to see where the focus is (WCAG 2.4.11 and 2.4.12), and a
// browser brings a control into view only when it is off screen, never from under something of
// the page's own. Only focus the browser rings is kept clear: what a press focuses lies under
// the pointer already, and a page scrolled mid-press sends its click to whatever moved there.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Ref, ShallowRef } from 'vue'

/** The control with focus, while it is focus a person follows by its ring. */
function ringed(): Element | null {
  const focused = document.activeElement
  return focused?.matches(':focus-visible') ? focused : null
}

/**
 * How much of `target` `cover` hides on screen, in square pixels: as much as their boxes share,
 * where what lies on top there is `cover`, else none. Nothing hides what holds it, or what it
 * holds.
 */
function hiddenPart(cover: Element, target: Element): number {
  if (cover.contains(target) || target.contains(cover)) {
    return 0
  }
  const over = cover.getBoundingClientRect()
  const under = target.getBoundingClientRect()
  const left = Math.max(over.left, under.left)
  const right = Math.min(over.right, under.right)
  const top = Math.max(over.top, under.top)
  const bottom = Math.min(over.bottom, under.bottom)
  if (left >= right || top >= bottom) {
    return 0
  }
  // Something drawn over both (an open dialog, a menu) is no part of the cover, and a control
  // drawn over it is not under it.
  const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
  return hit !== null && cover.contains(hit) ? (right - left) * (bottom - top) : 0
}

/** The box `element` scrolls in, and sticks in: the nearest around it that scrolls, else the page. */
function scrollerOf(element: Element): HTMLElement {
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement) {
    if (/^(auto|scroll|hidden|overlay)$/.test(getComputedStyle(at).overflowY)) {
      return at
    }
  }
  return document.documentElement
}

/** The name of the room a box keeps at its foot for its save bars, and its mark. */
const ROOM = '--kit-save-bar-room'
const ROOM_MARK = 'data-kit-save-bar-room'

// The room each save bar keeps at the foot of the box it scrolls in. A box may hold more than
// one bar at a time, and keeps the most any of them asks for until the last goes.
const rooms = new Map<HTMLElement, Map<HTMLElement, number>>()

function keepRoom(scroller: HTMLElement, bar: HTMLElement, room: number | null): void {
  const kept = rooms.get(scroller) ?? new Map<HTMLElement, number>()
  if (room === null) {
    kept.delete(bar)
  } else {
    kept.set(bar, room)
  }
  if (kept.size === 0) {
    rooms.delete(scroller)
    scroller.removeAttribute(ROOM_MARK)
    scroller.style.removeProperty(ROOM)
    return
  }
  rooms.set(scroller, kept)
  scroller.setAttribute(ROOM_MARK, '')
  scroller.style.setProperty(ROOM, `${String(Math.max(...kept.values()))}px`)
}

/** How far a bar is held up from the foot of its box, which is the gap it keeps over focus too. */
function liftOf(bar: Element): number {
  return parseFloat(getComputedStyle(bar).bottom) || 0
}

/** Scrolls the control with focus up clear of `bar`, if the bar lies over it. */
function clear(bar: HTMLElement, scroller: HTMLElement): void {
  const focused = ringed()
  if (!focused || hiddenPart(bar, focused) === 0) {
    return
  }
  const shown = focused.getBoundingClientRect()
  // No higher than the top of the view, under whatever the box keeps room for there (a sticky
  // header's `scroll-padding-top`): a control taller than the room left shows from its start.
  const top =
    scroller === document.documentElement
      ? 0
      : scroller.getBoundingClientRect().top + scroller.clientTop
  const headroom = shown.top - top - (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0)
  const by = Math.min(shown.bottom - (bar.getBoundingClientRect().top - liftOf(bar)), headroom)
  if (by > 0) {
    scroller.scrollBy({ top: by, behavior: 'instant' })
  }
}

/**
 * Keeps the control with focus clear of a save bar while the bar is drawn. The box the bar
 * scrolls in keeps room at its foot for it (`--kit-save-bar-room`, read by that box's
 * `scroll-padding-bottom`): its height, its lift from the foot, and as much again as a gap, so
 * a control the browser brings into view lands above it. A control already on screen under the
 * bar, which the browser leaves where it is, is scrolled up clear as it takes focus, as is the
 * one with focus when the bar shows or grows over it.
 */
export function useSaveBarRoom(bar: Readonly<ShallowRef<HTMLElement | null>>): void {
  watch(
    bar,
    (element, _, onCleanup) => {
      if (!element) {
        return
      }
      const scroller = scrollerOf(element)
      let frame = 0
      const measure = (): void => {
        keepRoom(
          scroller,
          element,
          Math.ceil(element.getBoundingClientRect().height + 2 * liftOf(element)),
        )
        clear(element, scroller)
      }
      // A frame on, once the browser has scrolled the control into view, as far as it does.
      const focused = (): void => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          clear(element, scroller)
        })
      }
      const sizes = new ResizeObserver(measure)
      measure()
      sizes.observe(element)
      document.addEventListener('focusin', focused)
      onCleanup(() => {
        cancelAnimationFrame(frame)
        sizes.disconnect()
        document.removeEventListener('focusin', focused)
        keepRoom(scroller, element, null)
      })
    },
    { flush: 'post' },
  )
}

/** The class that holds the toasts at the screen's foot. */
const AT_FOOT = 'kit-toast-stack--bottom'

/**
 * The class that keeps the toasts to an edge of the screen: the top, but the foot while they
 * would lie over the control with focus at the top, and the top again once they would lie over
 * it at the foot, or the last of them goes. They move only to hide less of it: a control too
 * tall to clear (a table's frame that scrolls) keeps them where they hide the least. Asked again
 * as focus moves, as anything scrolls, as the window resizes and as toasts come and go; `stack`
 * is the box that holds them.
 */
export function useToastEdge(
  stack: () => HTMLElement | null,
): Readonly<Ref<Record<string, boolean>>> {
  const atFoot = ref(false)
  let frame = 0

  function place(): void {
    const element = stack()
    if (!element) {
      return
    }
    const toasts = [...element.children]
    if (toasts.length === 0) {
      atFoot.value = false
      return
    }
    const focused = ringed()
    if (!focused) {
      return
    }
    const hidden = (): number =>
      toasts.reduce((part, toast) => part + hiddenPart(toast, focused), 0)
    const here = hidden()
    if (here === 0) {
      return
    }
    // Measured at the other edge, and put back for the binding to move them, in one frame.
    element.classList.toggle(AT_FOOT)
    const there = hidden()
    element.classList.toggle(AT_FOOT)
    if (there < here) {
      atFoot.value = !atFoot.value
    }
  }

  // Once a frame, after the browser has scrolled a control focus reached into view.
  function soon(): void {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(place)
  }

  // Asked as the toasts come and go in the same frame they are drawn, so a toast raised over
  // the control with focus never shows there first.
  let sizes: ResizeObserver | undefined
  onMounted(() => {
    sizes = new ResizeObserver(place)
    const element = stack()
    if (element) {
      sizes.observe(element)
    }
    document.addEventListener('focusin', soon)
    document.addEventListener('scroll', soon, { capture: true, passive: true })
    window.addEventListener('resize', soon)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    sizes?.disconnect()
    document.removeEventListener('focusin', soon)
    document.removeEventListener('scroll', soon, { capture: true })
    window.removeEventListener('resize', soon)
  })

  return computed(() => ({ [AT_FOOT]: atFoot.value }))
}
