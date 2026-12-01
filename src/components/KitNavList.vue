<script setup lang="ts">
// A list of links to the pages of one part of an app: a settings area's sections, a record's
// pages, a console's menu. `<KitNavList label="Settings" :items="sections" />`. Each item is a
// link, never a button that calls the router, so it opens in a new tab as a link does; through
// RouterLink where the app has Vue Router. The page on screen is drawn bold, on the sunken
// surface, with a bar of the accent at its start, and is `aria-current="page"`, so it never rests
// on color alone. With Vue Router the list finds that page itself: the item it leads to, or else
// the one holding it (a ticket's page under Tickets), marked `aria-current="true"`, the deepest
// where several hold it. An item with `exact`, such as a part's overview, is marked on its own
// page alone. Without the router, `current` marks it. An item's icon comes from the `icon` slot.
//
// Items with a `group` gather under that heading, where its first item stands, and items with
// none keep their own place among the groups. Given `foldable`, each heading is a button that
// folds its links away. The group holding the page on screen opens by itself, on the first visit
// and on each move into it, and the rest stay as the person left them, kept in this browser under
// `remember`. Folded, a heading holding the page on screen is marked as its link would be, and is
// described as holding it (`holdingText`), so its name stays its words. Below `foldBelow` of the
// window's width (a phone's, by default) the list folds away behind a button with the list's name
// and the page on screen, which opens it, and it folds again once another page is chosen;
// `horizontal` lays the links out in a row instead, as tabs over the page's content, for a few
// pages of one record. The chevrons come from the `chevron` slot.
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import KitGlyph from './KitGlyph.vue'
import { appRouter, appRouterLink, linkBinding, routePath } from './links'
import type { KitLinkTarget } from './links'
import type { KitOptionRun } from './options'
import { filled } from './slots'

/** One link in a KitNavList. */
export interface KitNavItem {
  label: string
  /** Where it leads: a RouterLink's `to`, or an address. */
  to: KitLinkTarget
  /** Whether it is the page on screen, where the app has no Vue Router to say so. */
  current?: boolean
  /** Whether it is marked on its own page alone, never one under it, as a part's overview is. */
  exact?: boolean
  /** The heading it sits under. */
  group?: string
}

const props = withDefaults(
  defineProps<{
    /** What the links are the pages of, which names the navigation: "Settings". */
    label: string
    items: KitNavItem[]
    /** Whether each heading folds its links away. */
    foldable?: boolean
    /** The name the open headings are kept under in this browser; none keeps them. */
    remember?: string
    /** Lays the links out in a row, as tabs. */
    horizontal?: boolean
    /** What describes a folded heading that holds the page on screen. */
    holdingText?: string
    /** The window's width below which the list folds behind its button, as CSS writes it. */
    foldBelow?: string
  }>(),
  {
    foldable: false,
    remember: undefined,
    horizontal: false,
    holdingText: 'holds the page on screen',
    foldBelow: '40rem',
  },
)

defineSlots<{
  /** An item's icon, from the app's own set. */
  icon?: (props: { item: KitNavItem }) => unknown
  /** The chevron on the phone's button and each folding heading, which turns as it opens. */
  chevron?: () => unknown
}>()

const routerLink = appRouterLink()
const router = routerLink ? appRouter() : undefined
const listId = `${useId()}-list`

/** The runs the items stand in: a heading's together where its first stands, the rest in place. */
const runs = computed(() => {
  const gathered: KitOptionRun<KitNavItem>[] = []
  for (const item of props.items) {
    const last = gathered.at(-1)
    const heading =
      item.group === undefined ? undefined : gathered.find((run) => run.heading === item.group)
    if (heading) {
      heading.options.push(item)
    } else if (item.group === undefined && last && last.heading === undefined) {
      last.options.push(item)
    } else {
      gathered.push({ heading: item.group, options: [item] })
    }
  }
  return gathered
})

// Whether the window is narrower than `foldBelow`, where the list folds behind its button. A media
// query can't read a prop, so the window is asked here.
const narrow = ref(false)
let width: MediaQueryList | undefined

function measure(): void {
  narrow.value = width?.matches ?? false
}

watch(
  () => props.foldBelow,
  (below) => {
    width?.removeEventListener('change', measure)
    width =
      typeof window.matchMedia === 'function' ? window.matchMedia(`(width < ${below})`) : undefined
    width?.addEventListener('change', measure)
    measure()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  width?.removeEventListener('change', measure)
})

/** The item for the page on screen, and whether it leads there itself or holds the page. */
const here = computed<{ item: KitNavItem; exact: boolean } | undefined>(() => {
  const marked = props.items.find((item) => item.current)
  if (marked || !router) {
    return marked && { item: marked, exact: true }
  }
  const path = router.currentRoute.value.path
  let found: { item: KitNavItem; exact: boolean; length: number } | undefined
  for (const item of props.items) {
    const leads = routePath(router, item.to)
    const holds = leads !== undefined && !item.exact && path.startsWith(`${leads}/`)
    if (leads !== undefined && (leads === path || holds) && leads.length > (found?.length ?? -1)) {
      found = { item, exact: leads === path, length: leads.length }
    }
  }
  return found && { item: found.item, exact: found.exact }
})

// Whether the list is open on a phone, where it folds away behind its button.
const open = ref(false)

/** Where the open headings are kept in this browser, if anywhere. */
function keptName(): string | undefined {
  return props.remember ? `kit-nav-list:${props.remember}` : undefined
}

function readKept(): string[] {
  const name = keptName()
  try {
    const kept: unknown = name ? JSON.parse(localStorage.getItem(name) ?? '[]') : []
    return Array.isArray(kept)
      ? kept.filter((heading): heading is string => typeof heading === 'string')
      : []
  } catch {
    // Storage refused, or something not the list's under the name: each heading starts folded.
    return []
  }
}

// The headings open now: those the person opened, and the one holding the page on screen.
const opened = ref(new Set<string>(readKept()))

function keep(): void {
  const name = keptName()
  try {
    if (name) {
      localStorage.setItem(name, JSON.stringify([...opened.value]))
    }
  } catch {
    // A browser that keeps nothing still folds and opens the headings for this visit.
  }
}

function fold(heading: string): void {
  const next = new Set(opened.value)
  if (!next.delete(heading)) {
    next.add(heading)
  }
  opened.value = next
  keep()
}

function shown(heading: string | undefined): boolean {
  return !props.foldable || heading === undefined || opened.value.has(heading)
}

/** Whether a folded heading holds the page on screen. */
function holding(heading: string): boolean {
  return !opened.value.has(heading) && here.value?.item.group === heading
}

// A move to another page folds the phone's list away and opens the heading holding it.
watch(
  () => here.value?.item,
  (item) => {
    open.value = false
    if (props.foldable && item?.group !== undefined && !opened.value.has(item.group)) {
      opened.value = new Set([...opened.value, item.group])
      keep()
    }
  },
  { immediate: true },
)

/** What an item's link binds: where it leads, and whether it is the page on screen or holds it. */
function link(item: KitNavItem): Record<string, unknown> {
  // Bound only where it is marked: one bound as undefined would wipe RouterLink's own.
  const current =
    here.value?.item === item ? { 'aria-current': here.value.exact ? 'page' : 'true' } : {}
  return { ...linkBinding(routerLink, item.to), ...current }
}
</script>

<template>
  <nav
    class="kit-nav-list"
    :class="{ 'is-horizontal': horizontal, 'is-open': open, 'is-narrow': narrow }"
    :aria-label="label"
  >
    <button
      v-if="!horizontal"
      type="button"
      class="kit-nav-list__toggle"
      :aria-expanded="open"
      :aria-controls="listId"
      @click="open = !open"
    >
      {{ label }}
      <span v-if="here" class="kit-nav-list__toggle-page">{{ here.item.label }}</span>
      <span class="kit-nav-list__chevron" aria-hidden="true">
        <slot name="chevron"><KitGlyph name="chevron" /></slot>
      </span>
    </button>
    <div :id="listId" class="kit-nav-list__body">
      <div
        v-for="(run, at) in runs"
        :key="run.heading ?? `links-${String(at)}`"
        class="kit-nav-list__run"
      >
        <template v-if="run.heading">
          <template v-if="foldable">
            <button
              type="button"
              class="kit-nav-list__heading kit-nav-list__fold"
              :class="{ 'is-holding': holding(run.heading) }"
              :aria-expanded="shown(run.heading)"
              :aria-controls="`${listId}-${String(at)}`"
              :aria-describedby="
                holding(run.heading) ? `${listId}-${String(at)}-holding` : undefined
              "
              @click="fold(run.heading)"
            >
              {{ run.heading }}
              <span class="kit-nav-list__chevron" aria-hidden="true">
                <slot name="chevron"><KitGlyph name="chevron" /></slot>
              </span>
            </button>
            <span v-if="holding(run.heading)" :id="`${listId}-${String(at)}-holding`" hidden>{{
              holdingText
            }}</span>
          </template>
          <span v-else :id="`${listId}-${String(at)}-heading`" class="kit-nav-list__heading">
            {{ run.heading }}
          </span>
        </template>
        <ul
          v-show="shown(run.heading)"
          :id="`${listId}-${String(at)}`"
          class="kit-nav-list__links"
          :aria-labelledby="
            run.heading && !foldable ? `${listId}-${String(at)}-heading` : undefined
          "
        >
          <li v-for="item in run.options" :key="item.label">
            <component :is="routerLink ?? 'a'" class="kit-nav-list__link" v-bind="link(item)">
              <span
                v-if="filled($slots.icon, { item })"
                class="kit-nav-list__icon"
                aria-hidden="true"
              >
                <slot name="icon" :item="item" />
              </span>
              {{ item.label }}
            </component>
          </li>
        </ul>
      </div>
    </div>
  </nav>
</template>

<style scoped>
/*
 * Each link is a touch target's height. A hover takes a plain button's 6% wash of the text
 * color; the page on screen is bold on the sunken surface, with the accent's bar at its start
 * (under it, in a row), each a pair contrast.ts measures.
 */
@layer kit {
  .kit-nav-list {
    min-width: 0;
  }

  .kit-nav-list__body {
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-sm);
  }

  .kit-nav-list__links {
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-2xs);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .kit-nav-list__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--kit-space-xs);
    padding: var(--kit-space-2xs) var(--kit-space-sm);
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-weight: var(--kit-font-weight-strong);
  }

  .kit-nav-list__toggle,
  .kit-nav-list__fold {
    box-sizing: border-box;
    width: 100%;
    min-height: var(--kit-control-height);
    border: 0;
    border-radius: var(--kit-radius-md);
    background: transparent;
    font-family: inherit;
    text-align: start;
    cursor: pointer;
  }

  .kit-nav-list__toggle {
    display: none;
    align-items: center;
    justify-content: space-between;
    gap: var(--kit-space-xs);
    padding: var(--kit-space-xs) var(--kit-space-sm);
    border: var(--kit-control-border-width) solid var(--kit-control-border);
    background: var(--kit-surface-raised);
    color: var(--kit-text);
    font-size: inherit;
    font-weight: var(--kit-font-weight-strong);
  }

  /* The page on screen, after the list's name, where it stays on one line. */
  .kit-nav-list__toggle-page {
    overflow: hidden;
    margin-inline-start: auto;
    color: var(--kit-text-muted);
    font-weight: normal;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Lined up with the links' words, past the bar a heading holding the page on screen takes. */
  .kit-nav-list__fold {
    border-inline-start: 3px solid transparent;
  }

  .kit-nav-list__link {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--kit-space-xs);
    min-height: var(--kit-control-height);
    padding: var(--kit-space-xs) var(--kit-space-sm);
    border-inline-start: 3px solid transparent;
    border-radius: var(--kit-radius-md);
    color: var(--kit-text);
    text-decoration: none;
  }

  .kit-nav-list__toggle:focus-visible,
  .kit-nav-list__fold:focus-visible,
  .kit-nav-list__link:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: calc(-1 * var(--kit-focus-ring-width));
  }

  .kit-nav-list__toggle:hover,
  .kit-nav-list__fold:hover,
  .kit-nav-list__link:hover {
    background: color-mix(in srgb, var(--kit-text) 6%, transparent);
  }

  .kit-nav-list__link:hover {
    text-decoration: underline;
  }

  .kit-nav-list__link[aria-current='page'],
  .kit-nav-list__link[aria-current='true'] {
    border-inline-start-color: var(--kit-accent);
    background: var(--kit-surface-sunken);
    font-weight: var(--kit-font-weight-strong);
  }

  /* Folded, a heading holding the page on screen is marked as its link would be. */
  .kit-nav-list__fold.is-holding {
    border-inline-start-color: var(--kit-accent);
    background: var(--kit-surface-sunken);
    color: var(--kit-text);
  }

  .kit-nav-list__icon {
    display: inline-flex;
    flex: none;
  }

  .kit-nav-list__chevron {
    display: inline-flex;
    flex: none;
    transition: transform var(--kit-duration-quick) ease;
  }

  [aria-expanded='true'] > .kit-nav-list__chevron {
    transform: rotate(180deg);
  }

  /* In a row: the links side by side, the page on screen marked under its words. */
  .kit-nav-list.is-horizontal .kit-nav-list__links {
    flex-flow: row wrap;
    gap: var(--kit-space-2xs);
    border-bottom: var(--kit-control-border-width) solid var(--kit-hairline);
  }

  .kit-nav-list.is-horizontal .kit-nav-list__link {
    border-inline-start: 0;
    border-bottom: 3px solid transparent;
    border-radius: var(--kit-radius-md) var(--kit-radius-md) 0 0;
  }

  .kit-nav-list.is-horizontal .kit-nav-list__link[aria-current='page'],
  .kit-nav-list.is-horizontal .kit-nav-list__link[aria-current='true'] {
    border-bottom-color: var(--kit-accent);
  }

  /* Narrower than `foldBelow`, a list down the side folds away behind its button. */
  .kit-nav-list.is-narrow:not(.is-horizontal) .kit-nav-list__toggle {
    display: flex;
  }

  .kit-nav-list.is-narrow:not(.is-horizontal, .is-open) .kit-nav-list__body {
    display: none;
  }

  .kit-nav-list.is-narrow.is-open .kit-nav-list__body {
    margin-block-start: var(--kit-space-xs);
  }

  @media (prefers-reduced-motion: reduce) {
    .kit-nav-list__chevron {
      transition: none;
    }
  }
}
</style>
