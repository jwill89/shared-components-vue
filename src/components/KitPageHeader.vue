<script setup lang="ts">
// The one page header every page opens with: the page's one h1, a line on what the page is for
// (the `description` prop, or its slot for a status line with markup), the trail of pages above
// it, and the page's own actions at its end. The trail is KitBreadcrumbs, which a page with no
// title of its own draws alone: it names only the pages above this one, hides its separators from
// screen readers, and moves within the app without a reload, a RouterLink where the app has Vue
// Router and a plain link where it hasn't. The `back` link does the same. The kit never imports
// Vue Router itself, so an app without it takes the kit just the same.
//
// Beside the title, the `help` slot takes a KitHelpTip on what the page is for, and before it the
// `icon` slot an icon from the app's own set, hidden from screen readers. `eyebrow` is a short line
// over the title, such as the kind of record the page shows ("Case file"), read before it. `back`
// is a link to the page someone came from, over everything else, for a page reached from a list,
// where "Back to the loans" says more than the trail does. The `crumb-icon` slot, given each crumb
// and its place in the trail, draws an icon from the app's own set before the crumb's words,
// hidden from screen readers, so the words alone still name the link.
//
// `layout="bar"` draws the header as a bar across the page: the title centered, the `start` slot
// at its start for a button such as Back or a menu's toggle, the `actions` at its end, and a
// rule in the highlight color under it. The title is the page's h1 in either layout.
import KitBreadcrumbs from './KitBreadcrumbs.vue'
import KitGlyph from './KitGlyph.vue'
import { appRouterLink, linkBinding } from './links'
import type { KitCrumb } from './links'
import { filled } from './slots'

defineProps<{
  title: string
  description?: string
  /** The pages above this one, outermost first. */
  crumbs?: KitCrumb[]
  /** A short line over the title: the kind of thing the page shows. */
  eyebrow?: string
  /** The page someone came from, as a link over the header: "Back to the loans". */
  back?: KitCrumb
  /** Stacked, the title at the start under the trail; or a bar, the title centered. */
  layout?: 'stacked' | 'bar'
}>()

defineSlots<{
  /** The page's own buttons, at the header's end. */
  actions?: () => unknown
  /** In a bar, what stands at its start, before the title: a Back button, a menu's toggle. */
  start?: () => unknown
  /** What the page is for, when it needs markup. */
  description?: () => unknown
  /** A KitHelpTip beside the title. */
  help?: () => unknown
  /** An icon before the title, from the app's own set. */
  icon?: () => unknown
  /** An icon before a crumb's words, from the app's own set, given the crumb and its place. */
  'crumb-icon'?: (props: { crumb: KitCrumb; index: number }) => unknown
}>()

// Vue Router registers RouterLink on the app; with no router, a crumb is a plain link.
const routerLink = appRouterLink()

function linkTo(to: KitCrumb['to']): Record<string, unknown> {
  return linkBinding(routerLink, to)
}
</script>

<template>
  <header class="kit-page-header" :class="{ 'kit-page-header--bar': layout === 'bar' }">
    <component
      :is="routerLink ?? 'a'"
      v-if="back"
      class="kit-page-header__back"
      v-bind="linkTo(back.to)"
    >
      <KitGlyph name="previous" />
      {{ back.label }}
    </component>
    <KitBreadcrumbs v-if="crumbs?.length" :crumbs="crumbs">
      <template v-if="$slots['crumb-icon']" #crumb-icon="place">
        <slot name="crumb-icon" v-bind="place" />
      </template>
    </KitBreadcrumbs>
    <div class="kit-page-header__row">
      <div v-if="layout === 'bar' && filled($slots.start)" class="kit-page-header__start">
        <slot name="start" />
      </div>
      <div class="kit-page-header__words">
        <p v-if="eyebrow" class="kit-page-header__eyebrow">{{ eyebrow }}</p>
        <div class="kit-page-header__heading">
          <span v-if="filled($slots.icon)" class="kit-page-header__icon" aria-hidden="true">
            <slot name="icon" />
          </span>
          <h1 class="kit-page-header__title">{{ title }}</h1>
          <span v-if="filled($slots.help)" class="kit-page-header__help"><slot name="help" /></span>
        </div>
        <div v-if="description || filled($slots.description)" class="kit-page-header__description">
          <slot name="description">{{ description }}</slot>
        </div>
      </div>
      <div v-if="filled($slots.actions)" class="kit-page-header__actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped>
@layer kit {
  .kit-page-header {
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-xs);
    margin-block-end: var(--kit-space-lg);
  }

  .kit-page-header__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--kit-space-md);
  }

  .kit-page-header__words {
    min-width: 0;
  }

  /* A link back is a touch target's height, its arrow the kit's own. */
  .kit-page-header__back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--kit-space-2xs);
    min-height: var(--kit-control-height);
    color: var(--kit-accent);
    font-size: var(--kit-text-size-sm);
    text-decoration: underline;
  }

  .kit-page-header__back:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-page-header__eyebrow {
    margin: 0 0 var(--kit-space-2xs);
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-weight: var(--kit-font-weight-strong);
  }

  .kit-page-header__heading {
    display: flex;
    align-items: center;
    gap: var(--kit-space-xs);
  }

  .kit-page-header__icon,
  .kit-page-header__help {
    display: inline-flex;
    flex: none;
  }

  .kit-page-header__icon {
    font-size: var(--kit-text-size-lg);
  }

  .kit-page-header__title {
    min-width: 0;
    margin: 0;
    font-family: var(--kit-font-heading);
    font-size: var(--kit-text-size-xl);
    line-height: var(--kit-line-height-heading);
    overflow-wrap: anywhere;
  }

  .kit-page-header__description {
    max-width: var(--kit-measure-prose);
    margin-block-start: var(--kit-space-xs);
    color: var(--kit-text-muted);
  }

  .kit-page-header__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kit-space-xs);
  }

  /* A bar: three columns, the title centered between two of a width, so it stays centered
     whatever stands at either end, or nothing. A rule in the highlight color runs under them,
     and the description under the rule, across the whole bar, so the middle column is only as
     wide as the title. Where the bar is too narrow for three, what stands at its ends shares a
     row over the title. */
  .kit-page-header--bar {
    container: kit-page-header / inline-size;
  }

  .kit-page-header--bar .kit-page-header__row {
    display: grid;
    grid-template-areas:
      '. eyebrow .'
      'start heading end'
      'rule rule rule'
      'description description description';
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 0 var(--kit-space-md);
  }

  .kit-page-header--bar .kit-page-header__row::after {
    content: '';
    grid-area: rule;
    margin-block-start: var(--kit-space-sm);
    border-block-start: var(--kit-control-border-width) solid var(--kit-highlight);
  }

  .kit-page-header--bar .kit-page-header__words {
    display: contents;
  }

  .kit-page-header--bar .kit-page-header__eyebrow {
    grid-area: eyebrow;
    text-align: center;
  }

  .kit-page-header--bar .kit-page-header__heading {
    grid-area: heading;
    justify-content: center;
    text-align: center;
  }

  .kit-page-header--bar .kit-page-header__description {
    grid-area: description;
    justify-self: center;
    margin-block-start: var(--kit-space-sm);
    text-align: center;
  }

  .kit-page-header__start {
    display: flex;
    flex-wrap: wrap;
    grid-area: start;
    align-items: center;
    justify-self: start;
    gap: var(--kit-space-xs);
  }

  .kit-page-header--bar .kit-page-header__actions {
    grid-area: end;
    justify-self: end;
    justify-content: flex-end;
  }

  @container kit-page-header (width < 40rem) {
    .kit-page-header--bar .kit-page-header__row {
      grid-template-areas:
        'start end'
        'eyebrow eyebrow'
        'heading heading'
        'rule rule'
        'description description';
      grid-template-columns: auto 1fr;
    }

    .kit-page-header--bar .kit-page-header__start,
    .kit-page-header--bar .kit-page-header__actions {
      margin-block-end: var(--kit-space-sm);
    }
  }
}
</style>
