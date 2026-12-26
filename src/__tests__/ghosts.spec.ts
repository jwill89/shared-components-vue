// @vitest-environment node
// No DOM here, and under jsdom import.meta.url is a page's address rather than this file's.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// A button with neither an edge nor a fill doesn't look like something to press, so the kit draws
// none for an action. `plain` stays for the marks inside something with an edge of its own: a
// field's or a chip's own button, the cross in a dialog's corner, a tool in the editor's toolbar.

const src = fileURLToPath(new URL('..', import.meta.url))

/** Each component that holds such a mark, and what the mark is. */
const MARKS: Readonly<Record<string, string>> = {
  'components/KitCombobox.vue': 'clears the field or takes off a chip, from inside their edges',
  'components/KitDialog.vue': 'the cross in the corner',
  'components/KitDrawer.vue': 'the cross in the corner',
  'components/KitHelpTip.vue': 'the question mark beside a label',
  'components/KitTagInput.vue': 'takes off a chip, from inside its edge',
  'components/KitTermSearch.vue': 'takes off a chip, from inside its edge',
  'components/KitTextField.vue': 'shows a password, from inside the field’s edge',
  'components/KitToastList.vue': 'the cross in the corner',
  'editor/KitMarkdownEditor.vue': 'the tools of the toolbar, which has an edge of its own',
}

const drawn = ['components', 'editor'].flatMap((folder) =>
  readdirSync(join(src, folder))
    .filter((name) => name.endsWith('.vue'))
    .map((name) => {
      const path = join(src, folder, name)
      const template = readFileSync(path, 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
      return { file: relative(src, path).replaceAll('\\', '/'), template }
    }),
)

/** The tags of a template's buttons drawn `quiet` or `plain`. */
function ghosts(template: string): string[] {
  return [...template.matchAll(/<Kit(?:Icon|Copy)?Button\b(?:[^>"]|"[^"]*")*>/g)]
    .map((found) => found[0])
    .filter((tag) => /variant="[^"]*\b(?:quiet|plain)\b[^"]*"/.test(tag))
}

describe('buttons with neither an edge nor a fill', () => {
  it('are only the marks named here', () => {
    const holding = drawn.filter(({ template }) => ghosts(template).length > 0)
    expect(holding.map(({ file }) => file).sort()).toEqual(Object.keys(MARKS).sort())
  })

  it('show only an icon, so no button with words is one', () => {
    const worded = drawn.flatMap(({ file, template }) =>
      ghosts(template)
        .filter((tag) => !tag.startsWith('<KitIconButton'))
        .map((tag) => `${file}: ${tag}`),
    )
    expect(worded).toEqual([])
  })
})
