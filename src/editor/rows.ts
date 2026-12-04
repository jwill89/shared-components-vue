// Where KitMarkdownEditor's toolbar breaks its tools into rows. A browser left to wrap them fills
// each row as far as it goes, so a toolbar a little narrower than its tools leaves one alone on
// the last row, which reads as a tool forgotten. `toolRows` chooses each row's start instead, from
// the widths the page measured: no row holds a single tool where any choice avoids it, the rows
// are as few as fit, a row starts where a group does wherever it can, and of what is left the
// rows are as even as they come, the widest as narrow as it can be.

/** The toolbar as the page lays it out, in pixels. */
export interface ToolbarSpace {
  /** The width the rows have. */
  width: number
  /** Each tool's width, in the toolbar's order. */
  tools: readonly number[]
  /** Where each group after the first starts, as the index of its first tool. */
  groupStarts: ReadonlySet<number>
  /** A separator between two groups in one row, with its margins. */
  separator: number
  /** The gap between two things in a row: two tools, or a tool and a separator. */
  gap: number
}

// A row is said to fit within half a pixel more than the width, since a browser lays fractions
// out that its measures round.
const SLACK = 0.5

/** What a choice of rows costs, compared in this order: fewer of each is better. */
interface Cost {
  /** Rows of a single tool. */
  singles: number
  rows: number
  /** Rows that start inside a group. */
  splits: number
  /** The widest row's width. */
  widest: number
}

function cheaper(a: Cost, b: Cost): boolean {
  if (a.singles !== b.singles) {
    return a.singles < b.singles
  }
  if (a.rows !== b.rows) {
    return a.rows < b.rows
  }
  if (a.splits !== b.splits) {
    return a.splits < b.splits
  }
  return a.widest < b.widest - SLACK
}

/** The cheapest rows for the tools from one of them to the end: their cost, and where the second row starts. */
interface Plan {
  cost: Cost
  next: number
}

const NOTHING: Cost = { singles: 0, rows: 0, splits: 0, widest: 0 }

/**
 * Where each row after the first starts, as the index of its first tool: none when every tool
 * fits in one row, or when there is nothing to measure (no width, as in a page not laid out).
 * A separator at a row's start is left out, and is never counted in a row.
 */
export function toolRows(space: ToolbarSpace): number[] {
  const { width, tools, groupStarts, separator, gap } = space
  const count = tools.length
  if (count < 2 || width <= 0) {
    return []
  }

  /** The width of tools `from` up to `to` (not included) as one row. */
  function rowWidth(from: number, to: number): number {
    let drawn = 0
    let things = 0
    tools.slice(from, to).forEach((tool, offset) => {
      if (offset > 0 && groupStarts.has(from + offset)) {
        drawn += separator
        things++
      }
      drawn += tool
      things++
    })
    return drawn + gap * (things - 1)
  }

  // Each plan is a first row and the cheapest rows of what follows it, worked out once for each
  // tool a row can start at.
  const plans = new Map<number, Plan>()

  function plan(from: number): Plan {
    const known = plans.get(from)
    if (known) {
      return known
    }
    /** The first row running up to `to`, and the cheapest rows after it. */
    const rowTo = (to: number): Plan => {
      const rest = to === count ? NOTHING : plan(to).cost
      return {
        next: to,
        cost: {
          singles: rest.singles + (to - from === 1 ? 1 : 0),
          rows: rest.rows + 1,
          splits: rest.splits + (to < count && !groupStarts.has(to) ? 1 : 0),
          widest: Math.max(rest.widest, rowWidth(from, to)),
        },
      }
    }
    // A tool too wide alone still takes a row; past one tool, a row only grows wider.
    let chosen = rowTo(from + 1)
    for (let to = from + 2; to <= count && rowWidth(from, to) <= width + SLACK; to++) {
      const other = rowTo(to)
      if (cheaper(other.cost, chosen.cost)) {
        chosen = other
      }
    }
    plans.set(from, chosen)
    return chosen
  }

  const starts: number[] = []
  for (let at = plan(0).next; at < count; at = plan(at).next) {
    starts.push(at)
  }
  return starts
}
