// A grid of rows put in order by hand: which place a card carried over the grid is nearest, and
// where the rest are drawn while it is held there. KitReorderList draws the grid.

/** Where a card stands, measured as the one in hand was picked up. */
export interface Place {
  left: number
  top: number
  width: number
  height: number
}

/** The place the card at `at` is drawn in while the one at `from` is held over `to`. */
export function placeWhile(at: number, from: number, to: number): number {
  if (at === from) {
    return to
  }
  if (from < at && at <= to) {
    return at - 1
  }
  return to <= at && at < from ? at + 1 : at
}

/**
 * The place nearest a point: the nearest line of cards, then the nearest card in it, so one let go
 * in the room after a short last line goes last, not into the line above.
 */
export function nearestPlace(places: readonly Place[], x: number, y: number): number {
  let nearest = 0
  let least = { down: Infinity, across: Infinity }
  places.forEach((place, index) => {
    // Whole pixels, so cards the browser lays a fraction apart are still one line.
    const down = Math.round(Math.abs(place.top + place.height / 2 - y))
    const across = Math.abs(place.left + place.width / 2 - x)
    if (down < least.down || (down === least.down && across < least.across)) {
      nearest = index
      least = { down, across }
    }
  })
  return nearest
}

/** How many cards stand on a grid's first line. */
export function cardsAcross(places: readonly Place[]): number {
  return places.filter((place) => Math.round(place.top) === Math.round(places[0]?.top ?? 0)).length
}
