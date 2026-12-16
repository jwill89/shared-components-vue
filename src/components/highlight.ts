import { computed, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

/** What Reka's ComboboxRoot lends a template ref, for the highlight in its list. */
export interface HighlightRoot {
  highlightedElement?: HTMLElement
  highlightItem?: (value: unknown, options?: { focus?: boolean }) => void
  highlightFirstItem?: () => void
}

/** What Reka's ComboboxRoot says, in its `highlight` event, it has highlighted. */
export interface Highlighted {
  ref: HTMLElement
  value: unknown
}

/**
 * The option highlighted in a combobox's open list, which its box names as its active descendant
 * and Enter picks, for KitCombobox and KitTermSearch.
 *
 * Reka's own active descendant keeps naming the option it last highlighted after typing has
 * filtered that option away or the list has closed, which leaves the attribute pointing at
 * nothing, so the box tracks the highlight itself from the `highlight` event. And Reka lets go of
 * the highlight when the pointer leaves its root, which holds the box, without saying so: the box
 * went on naming the option while Enter picked nothing. So while the list is open, the option
 * Reka lets go of is highlighted again (AGENTS.md, Known traps).
 *
 * Enter picks only an option Reka has highlighted, and a page's answer can be drawn before Reka
 * highlights its first option (in a page's own test, if never by a person), so `enterFirst` picks
 * the list's first option where Reka has none highlighted.
 */
export function useHighlight(
  root: Readonly<Ref<HighlightRoot | null>>,
  open: Readonly<Ref<boolean>>,
): {
  activeDescendant: ComputedRef<string | undefined>
  highlighted: (payload: Highlighted | undefined) => void
  highlightFirst: () => void
  enterFirst: (event: KeyboardEvent) => void
} {
  const id = ref<string>()
  let value: unknown

  function highlighted(payload: Highlighted | undefined): void {
    id.value = payload?.ref.id
    value = payload?.value
  }

  /** Highlights the list's first option, which Enter then picks, and lets go of one now gone. */
  function highlightFirst(): void {
    root.value?.highlightFirstItem?.()
    if (id.value && !document.getElementById(id.value)) {
      id.value = undefined
    }
  }

  /**
   * Enter in the box with the list open and no option highlighted in it, which Reka would let
   * pass, picks the list's first option as Reka picks a highlighted one, by clicking it. An option
   * that can't be chosen is passed over, the list's waiting and empty lines among them.
   */
  function enterFirst(event: KeyboardEvent): void {
    if (!open.value || root.value?.highlightedElement?.isConnected) {
      return
    }
    const box = event.currentTarget as HTMLElement
    const first = document
      .getElementById(box.getAttribute('aria-controls') ?? '')
      ?.querySelector<HTMLElement>('[role="option"]:not([aria-disabled="true"])')
    if (first) {
      event.preventDefault()
      first.click()
    }
  }

  watch(
    () => root.value?.highlightedElement,
    (element) => {
      if (element || !open.value || !id.value || !document.getElementById(id.value)) {
        return
      }
      root.value?.highlightItem?.(value, { focus: false })
    },
  )

  return {
    activeDescendant: computed(() => (open.value ? id.value : undefined)),
    highlighted,
    highlightFirst,
    enterFirst,
  }
}
