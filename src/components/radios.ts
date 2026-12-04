// What KitRadioGroup and KitRating share as radio groups on Reka's.

const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

/**
 * Reka chooses the radio an arrow key moves to only while the key is still down as focus lands,
 * which a key pressed and let go at once, by an on-screen keyboard or a switch, is not. So a group
 * hands its keydown here, and `choose` is called with the id of the radio focus has reached, once
 * the key has moved it; the group chooses that answer itself.
 */
export function afterArrow(event: KeyboardEvent, choose: (focusedId: string) => void): void {
  if (!ARROWS.has(event.key)) {
    return
  }
  setTimeout(() => {
    const focused = document.activeElement
    if (focused?.id) {
      choose(focused.id)
    }
  }, 0)
}
