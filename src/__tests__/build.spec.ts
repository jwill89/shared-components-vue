// @vitest-environment node
// No DOM here, and under jsdom import.meta.url is a page's address rather than this file's.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// An app's bundler can put a component in the chunk that uses it, apart from the rest, only where
// it has a file of its own. So the package is built here as `npm run build` builds it, in memory,
// and each file it would write is read.

const root = fileURLToPath(new URL('../..', import.meta.url))

const manifest = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as {
  sideEffects: string[]
  exports: Record<string, string | { default: string }>
}

/** Each JavaScript file built, by its path in dist/, with the source files it is made from. */
const scripts = new Map<string, string[]>()
/** Every stylesheet built. */
const stylesheets: string[] = []

beforeAll(async () => {
  // Vitest's own `test` would have the Vue plugin write what it writes for development.
  vi.stubEnv('NODE_ENV', 'production')
  const built = await build({ root, logLevel: 'error', build: { write: false } })
  for (const file of [built]
    .flat()
    .flatMap((result) => ('output' in result ? result.output : []))) {
    if (file.type === 'chunk') {
      // A component's script and styles are modules of their own, told apart by a query.
      const sources = file.moduleIds.map((id) => id.replace(/\?.*$/, ''))
      scripts.set(file.fileName, [...new Set(sources)])
    } else if (file.fileName.endsWith('.css')) {
      stylesheets.push(file.fileName)
    }
  }
}, 60_000)

afterAll(() => {
  vi.unstubAllEnvs()
})

describe('the package build', () => {
  it('writes a file for each source module, holding that module alone', () => {
    expect([...scripts.keys()]).toContain('components/KitButton.vue.js')
    expect([...scripts].filter(([, sources]) => sources.length > 1)).toEqual([])
  })

  it('copies nothing from a dependency', () => {
    expect(
      [...scripts].filter(([, sources]) => sources.some((id) => id.includes('node_modules'))),
    ).toEqual([])
  })

  it('gathers every style into the one stylesheet', () => {
    expect(stylesheets).toEqual(['style.css'])
  })

  it('writes every file the package exports', () => {
    const exported = Object.values(manifest.exports).map((entry) =>
      (typeof entry === 'string' ? entry : entry.default).replace('./dist/', ''),
    )
    expect([...scripts.keys(), ...stylesheets]).toEqual(expect.arrayContaining(exported))
  })

  it('marks only the stylesheet as having side effects, so an unused file is dropped', () => {
    expect(manifest.sideEffects).toEqual(['**/*.css'])
  })
})
