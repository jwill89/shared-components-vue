// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { toolRows } from '../editor/rows'
import type { ToolbarSpace } from '../editor/rows'

// Where the Markdown editor's toolbar breaks its tools into rows: no tool alone on a row where a
// choice avoids it, as few rows as fit, each row starting where a group does where it can, and
// the rows as even as they come. Each tool here is an icon button 32 pixels wide, 4 apart, with a
// separator of 9 between two groups in a row.
const TOOL = 32
const GAP = 4
const SEPARATOR = 9

/** A toolbar of icon buttons in groups of these sizes, the given width wide. */
function toolbar(groups: number[], width: number): ToolbarSpace {
  const groupStarts = new Set<number>()
  let count = 0
  for (const size of groups) {
    if (count > 0) {
      groupStarts.add(count)
    }
    count += size
  }
  return {
    width,
    tools: Array.from({ length: count }, () => TOOL),
    groupStarts,
    separator: SEPARATOR,
    gap: GAP,
  }
}

/** The tools of each row, by index, as the starts lay them out. */
function rowsOf(space: ToolbarSpace, starts: number[]): number[][] {
  const edges = [0, ...starts, space.tools.length]
  return edges.slice(1).map((end, at) => {
    const from = edges[at] ?? 0
    return Array.from({ length: end - from }, (_, step) => from + step)
  })
}

/** A row's width, its separators between groups counted and none at its start. */
function widthOf(space: ToolbarSpace, row: number[]): number {
  let drawn = 0
  let things = 0
  for (const at of row) {
    if (at !== row[0] && space.groupStarts.has(at)) {
      drawn += space.separator
      things++
    }
    drawn += space.tools[at] ?? 0
    things++
  }
  return drawn + space.gap * (things - 1)
}

describe('toolRows', () => {
  it('keeps every tool in one row when they fit', () => {
    expect(toolRows(toolbar([6, 8, 2], 800))).toEqual([])
  })

  it('has nothing to say with nothing to measure or one tool', () => {
    expect(toolRows(toolbar([6, 8, 2], 0))).toEqual([])
    expect(toolRows(toolbar([1], 20))).toEqual([])
  })

  it('never leaves the last tool alone where a browser would, and evens the rows', () => {
    // 15 of the 16 tools fit in 570 pixels, so a browser wraps the last alone. Two rows that
    // start at a group fit: 6 and 10, or 14 and 2; the first is the more even.
    const space = toolbar([6, 8, 2], 570)
    const starts = toolRows(space)
    expect(starts).toEqual([6])
    for (const row of rowsOf(space, starts)) {
      expect(row.length).toBeGreaterThan(1)
      expect(widthOf(space, row)).toBeLessThanOrEqual(570)
    }
  })

  it('keeps a group of one with others, starting the row at a group instead', () => {
    // The link alone after 11 tools: a browser would wrap it by itself.
    const space = toolbar([4, 7, 1], 420)
    expect(toolRows(space)).toEqual([4])
  })

  it('splits one group too wide for a row into even rows', () => {
    // Five of six fit; three and three is the even choice.
    expect(toolRows(toolbar([6], 180))).toEqual([3])
  })

  it('leaves out a separator at the start of a row, so a row that fits without it fits', () => {
    // Three tools fill 104 pixels exactly, and the second row starts at the second group.
    const space = toolbar([3, 3], 104)
    const starts = toolRows(space)
    expect(starts).toEqual([3])
    expect(rowsOf(space, starts).map((row) => widthOf(space, row))).toEqual([104, 104])
  })

  it('takes as few rows as fit before anything else', () => {
    // Two tools fit in 80 pixels and three don't: five tools take three rows, one alone.
    const space = toolbar([5], 80)
    const rows = rowsOf(space, toolRows(space))
    expect(rows).toHaveLength(3)
    expect(rows.filter((row) => row.length === 1)).toHaveLength(1)
  })

  it('gives a tool too wide for the toolbar a row of its own', () => {
    const space: ToolbarSpace = {
      ...toolbar([3], 100),
      tools: [TOOL, 200, TOOL],
    }
    expect(toolRows(space)).toEqual([1, 2])
  })

  it('counts half a pixel over as fitting, for the fractions a browser rounds', () => {
    expect(toolRows(toolbar([3, 3], 104 + 104 + GAP + SEPARATOR + GAP - 0.4))).toEqual([])
  })
})
