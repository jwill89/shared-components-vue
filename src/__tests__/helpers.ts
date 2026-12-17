import axe from 'axe-core'
import { vi } from 'vitest'
import { h, reactive } from 'vue'
import type { Component } from 'vue'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import KitFormField from '../components/KitFormField.vue'
import type { KitFieldBinding } from '../components/KitFormField.vue'

const cleanups: (() => void)[] = []

/**
 * What a listener on the window hears of a key pressed in `target`: each key that reaches it, and
 * whether it came cancelled, as a dialog's Escape listener reads it.
 */
export function keyHeard(target: Element, key: string): { key: string; cancelled: boolean }[] {
  const heard: { key: string; cancelled: boolean }[] = []
  const listen = (event: KeyboardEvent): void => {
    heard.push({ key: event.key, cancelled: event.defaultPrevented })
  }
  window.addEventListener('keydown', listen)
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  window.removeEventListener('keydown', listen)
  return heard
}

/**
 * A control inside a KitFormField, bound to it as a page binds it (`v-bind="field"`), its model
 * kept in step as a page's v-model keeps it, attached to the document so focus and axe see it,
 * and kept for `unmountKept`. `state.value` is the model as it stands.
 */
export function field(
  control: Component,
  value: unknown,
  fieldProps: Record<string, unknown> = {},
  controlProps: Record<string, unknown> = {},
  controlSlots: Record<string, (...args: never[]) => unknown> = {},
): { wrapper: VueWrapper; state: { value: unknown } } {
  const state = reactive({ value })
  const wrapper: VueWrapper = kept(
    mount(KitFormField, {
      props: { label: 'Name', ...fieldProps },
      slots: {
        default: (binding: KitFieldBinding) =>
          h(
            control,
            {
              ...binding,
              ...controlProps,
              modelValue: state.value,
              'onUpdate:modelValue': (next: unknown) => {
                state.value = next
              },
            },
            controlSlots,
          ),
      },
      attachTo: document.body,
    }),
  )
  return { wrapper, state }
}

/** The options of the list that is open, as their words. */
export function openOptions(): string[] {
  return [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())
}

/** An option of the open list, by its words. */
export function option(text: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (candidate) => candidate.textContent.trim() === text,
  )
  if (!found) {
    throw new Error(`No option "${text}" is open.`)
  }
  return found
}

/**
 * Lays the page out as a spec says, which jsdom can't: each element's box is what `box` gives
 * for it, or none, and what lies on top at a point is the last element in the page whose box
 * holds it, the later drawn over the earlier. jsdom has no `elementFromPoint`, and axe reads a
 * page with one as laid out, finding what isn't there, so it stands only until `unmountKept`.
 */
export function layOut(box: (element: Element) => DOMRect | undefined): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return box(this) ?? new DOMRect()
  })
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: (x: number, y: number): Element | null =>
      [...document.body.querySelectorAll('*')].reverse().find((element) => {
        const at = box(element)
        return at !== undefined && x >= at.left && x < at.right && y >= at.top && y < at.bottom
      }) ?? null,
  })
  cleanups.push(() => {
    Reflect.deleteProperty(document, 'elementFromPoint')
  })
}

/** Each ResizeObserver made since `sizesReported()`, which reports a size only when told to. */
export interface KitSizeWatcher {
  report: () => void
  watching: Element[]
}

/** Stands in a ResizeObserver that reports only when a spec says, and gives back each one made. */
export function sizesReported(): KitSizeWatcher[] {
  const made: KitSizeWatcher[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class implements KitSizeWatcher {
      watching: Element[] = []
      constructor(readonly report: () => void) {
        made.push(this)
      }
      observe(element: Element): void {
        this.watching.push(element)
      }
      unobserve(element: Element): void {
        this.watching = this.watching.filter((watched) => watched !== element)
      }
      disconnect(): void {
        this.watching = []
      }
    },
  )
  return made
}

/**
 * Holds each animation frame asked for until the spec draws one, and gives back the call that
 * draws it: each frame asked for by then, and not called off, runs once. A frame asked for while
 * one runs waits for the next, as in a browser.
 */
export function framesDrawn(): () => void {
  const asked = new Map<number, FrameRequestCallback>()
  let last = 0
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    last += 1
    asked.set(last, run)
    return last
  })
  vi.stubGlobal('cancelAnimationFrame', (frame: number) => {
    asked.delete(frame)
  })
  return () => {
    const due = [...asked.values()]
    asked.clear()
    for (const run of due) {
      run(0)
    }
  }
}

/** Keeps a wrapper to unmount after the test, so one test's leftovers never reach the next. */
export function kept<W extends VueWrapper>(wrapper: W): W {
  cleanups.push(() => {
    wrapper.unmount()
  })
  return wrapper
}

/** Unmounts every wrapper kept, and empties the document of what they teleported. */
export function unmountKept(): void {
  for (const cleanup of cleanups.splice(0)) {
    cleanup()
  }
  document.body.innerHTML = ''
}

/**
 * What axe finds wrong in what the wrapper renders, or in an element (the document's body,
 * for what a component teleports there), at WCAG 2.2 AA with its best practices, one line per
 * failing element. jsdom lays nothing out, so contrast is left to contrast.spec.ts and the
 * end-to-end suite, and `region` to the page, since a component alone sits in no landmark.
 */
export async function axeFindings(target: VueWrapper | Element): Promise<string[]> {
  const element = target instanceof Element ? target : target.element
  const results = await axe.run(
    { include: [element] },
    {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    },
  )
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')} — ${violation.help}`),
  )
}
