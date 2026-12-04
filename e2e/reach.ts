import type { Locator } from '@playwright/test'

/**
 * Whether a press lands on a control drawn smaller than its press area at each corner of a box
 * `width` by `height` centered on it, half a pixel inside, as a finger at the edge of a 44 px
 * target would. It brings the control into the middle of the screen first.
 */
export async function reachesAround(
  control: Locator,
  width: number,
  height: number = width,
): Promise<boolean> {
  return control.evaluate(
    (element, [across, down]) => {
      // A point off the screen lands on nothing.
      element.scrollIntoView({ block: 'center', inline: 'center' })
      const box = element.getBoundingClientRect()
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      return [-1, 1].every((sideways) =>
        [-1, 1].every((upward) => {
          const hit = document.elementFromPoint(
            x + sideways * (across / 2 - 0.5),
            y + upward * (down / 2 - 0.5),
          )
          return hit !== null && (hit === element || element.contains(hit))
        }),
      )
    },
    [width, height] as const,
  )
}
