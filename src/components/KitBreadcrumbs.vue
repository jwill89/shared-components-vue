<script setup lang="ts">
// The trail of pages above this one, one small line of links: for a page that shows no title of
// its own, such as a picture that leads its page, and the trail KitPageHeader draws over its
// title. It names only the pages above this one, outermost first, a separator hidden from screen
// readers between each two and none after the last. It moves within the app without a reload: each crumb is a
// RouterLink where the app has Vue Router, and a plain link, its `to` the address, where it
// hasn't. The `crumb-icon` slot, given each crumb and its place in the trail, draws an icon from
// the app's own set before the crumb's words, hidden from screen readers, so the words alone
// still name the link. With no crumbs, it draws nothing.
import { appRouterLink, linkBinding } from './links'
import type { KitCrumb } from './links'
import { filled } from './slots'

withDefaults(
  defineProps<{
    /** The pages above this one, outermost first. */
    crumbs: KitCrumb[]
    /** The trail's name, which a screen reader reads as the navigation's. */
    label?: string
  }>(),
  { label: 'Breadcrumb' },
)

defineSlots<{
  /** An icon before a crumb's words, from the app's own set, given the crumb and its place. */
  'crumb-icon'?: (props: { crumb: KitCrumb; index: number }) => unknown
}>()

// Vue Router registers RouterLink on the app; with no router, a crumb is a plain link.
const routerLink = appRouterLink()
</script>

<template>
  <nav v-if="crumbs.length" class="kit-breadcrumbs" :aria-label="label">
    <ol class="kit-breadcrumbs__list">
      <li
        v-for="(crumb, index) in crumbs"
        :key="`${index}-${crumb.label}`"
        class="kit-breadcrumbs__crumb"
      >
        <component
          :is="routerLink ?? 'a'"
          class="kit-breadcrumbs__link"
          v-bind="linkBinding(routerLink, crumb.to)"
        >
          <span
            v-if="filled($slots['crumb-icon'], { crumb, index })"
            class="kit-breadcrumbs__icon"
            aria-hidden="true"
          >
            <slot name="crumb-icon" :crumb="crumb" :index="index" />
          </span>
          {{ crumb.label }}
        </component>
        <span v-if="index < crumbs.length - 1" class="kit-breadcrumbs__separator" aria-hidden="true"
          >/</span
        >
      </li>
    </ol>
  </nav>
</template>

<style scoped>
@layer kit {
  .kit-breadcrumbs__list {
    display: flex;
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--kit-text-size-sm);
  }

  .kit-breadcrumbs__crumb {
    display: inline-flex;
    align-items: center;
    gap: var(--kit-space-xs);
    margin-inline-end: var(--kit-space-xs);
  }

  /* A crumb stands on its own, not in a sentence, so it is pressed over a control's 44 px each
     way, a short name ("Home") too, as WCAG 2.5.5 asks. Its words start where its area does, so
     the first crumb's line up with what is under them, where centered they sat inside it. */
  .kit-breadcrumbs__link {
    display: inline-flex;
    align-items: center;
    justify-content: flex-start;
    gap: var(--kit-space-2xs);
    min-block-size: var(--kit-control-height);
    min-inline-size: var(--kit-control-height);
    color: var(--kit-accent);
    text-align: start;
    text-decoration: underline;
    overflow-wrap: anywhere;
  }

  .kit-breadcrumbs__link:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-breadcrumbs__icon {
    display: inline-flex;
    flex: none;
  }

  .kit-breadcrumbs__separator {
    color: var(--kit-text-muted);
  }
}
</style>
