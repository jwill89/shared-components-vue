// Rows put in order by hand: which place a card carried over a grid is nearest, where the rest are
// drawn while it is held there, and what comes of rows that changed meanwhile. KitReorderList
// draws them.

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

/**
 * The rows as they are now, in the order their keys were put in. One the order doesn't name,
 * having come since, stays after the one it follows, and one gone since is left out.
 */
export function inOrder<T extends object>(
  rows: readonly T[],
  order: readonly (string | number)[],
  keyOf: (row: T) => string | number,
): T[] {
  const named = new Map(rows.map((row) => [keyOf(row), row]))
  const placed = order.flatMap((key) => named.get(key) ?? [])
  const known = new Set(order)
  rows.forEach((row, at) => {
    if (!known.has(keyOf(row))) {
      const before = rows[at - 1]
      placed.splice(before === undefined ? 0 : placed.indexOf(before) + 1, 0, row)
    }
  })
  return placed
}
