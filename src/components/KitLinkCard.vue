<script setup lang="ts">
// A card that is one link: a picture or an icon, a title, a line about it, and whatever details
// the page puts under them, all of it leading to one page. The link is the title's words alone, so
// a screen reader hears a short name in its list of links and still reads the rest of the card as
// text; the link's press area covers the whole card, and its focus ring goes round the card.
// Given `to`, it leads to a page of the app's own through RouterLink, where the app has Vue
// Router; given `href`, anywhere. An app's own attributes (a `target`, an `aria-current`) go on
// the link, its class and style on the card.
//
// The link lies over everything in the card, so the card holds nothing to press of its own: a card
// with buttons in it is a KitPagePanel with a link among them. A picture beside a title that says
// what it shows takes an empty `alt`. Cards laid out together are a list of the page's (`<ul>`),
// one card to an item, and cards in one row of a grid stand as tall as the tallest.
import { appRouterLink, linkBinding } from './links'
import type { KitLinkTarget } from './links'
import { splitAttrs } from './attrs'
import { filled } from './slots'

withDefaults(
  defineProps<{
    /** The card's heading, and the link's name. */
    title: string
    /** A page of the app's own it leads to, a RouterLink's `to`. */
    to?: KitLinkTarget
    /** Where it leads, for an address outside the app. */
    href?: string
    /** The heading's level: 2 under a page's h1, 3 or 4 where the cards sit under a heading. */
    level?: 2 | 3 | 4
    /** A short line over the title: the kind of thing the card leads to. */
    eyebrow?: string
    /** A line under the title. */
    description?: string
  }>(),
  { to: undefined, href: undefined, level: 2, eyebrow: undefined, description: undefined },
)

defineSlots<{
  /** The details under the title and its line. */
  default?: () => unknown
  /** A picture across the card's top, edge to edge. */
  media?: () => unknown
  /** An icon over the title, from the app's own set. */
  icon?: () => unknown
  /** A KitBadge after the title: that it is open now. */
  badge?: () => unknown
  /** Words at the card's foot, level across a row of cards: what following it does. */
  footer?: () => unknown
}>()

defineOptions({ inheritAttrs: false })
const { outer, inner } = splitAttrs()

const routerLink = appRouterLink()
</script>

<template>
  <article class="kit-link-card" v-bind="outer">
    <div v-if="filled($slots.media)" class="kit-link-card__media"><slot name="media" /></div>
    <div class="kit-link-card__body">
      <span v-if="filled($slots.icon)" class="kit-link-card__icon" aria-hidden="true">
        <slot name="icon" />
      </span>
      <p v-if="eyebrow" class="kit-link-card__eyebrow">{{ eyebrow }}</p>
      <div class="kit-link-card__heading">
        <component :is="`h${String(level)}`" class="kit-link-card__title">
          <component
            :is="to === undefined ? 'a' : (routerLink ?? 'a')"
            class="kit-link-card__link"
            v-bind="{ ...inner, ...(to === undefined ? { href } : linkBinding(routerLink, to)) }"
            >{{ title }}</component
          >
        </component>
        <slot name="badge" />
      </div>
      <p v-if="description" class="kit-link-card__description">{{ description }}</p>
      <div v-if="filled($slots.default)" class="kit-link-card__details"><slot /></div>
      <div v-if="filled($slots.footer)" class="kit-link-card__footer"><slot name="footer" /></div>
    </div>
  </article>
</template>

<!-- Unscoped, since the link is the app's RouterLink and the picture the app's own element. -->
<style>
@layer kit {
  .kit-link-card {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: 100%;
    margin: 0;
    padding: 0;
    border: var(--kit-control-border-width) solid var(--kit-hairline);
    border-radius: var(--kit-radius-md);
    background: var(--kit-surface-raised);
    color: var(--kit-text);
    transition: border-color var(--kit-duration-quick) ease-out;
  }

  .kit-link-card:hover {
    border-color: var(--kit-accent);
  }

  /* The picture is rounded with the card's top itself: a card that clipped it would clip the
     focus ring too. */
  .kit-link-card__media {
    overflow: hidden;
    border-start-start-radius: calc(var(--kit-radius-md) - var(--kit-control-border-width));
    border-start-end-radius: calc(var(--kit-radius-md) - var(--kit-control-border-width));
  }

  .kit-link-card__media > img {
    display: block;
    width: 100%;
    height: auto;
  }

  .kit-link-card__body {
    box-sizing: border-box;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--kit-space-xs);
    min-width: 0;
    padding: var(--kit-space-md);
  }

  .kit-link-card__icon {
    display: inline-flex;
    color: var(--kit-accent);
    font-size: var(--kit-text-size-xl);
  }

  .kit-link-card__eyebrow {
    margin: 0;
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-weight: var(--kit-font-weight-strong);
  }

  .kit-link-card__heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--kit-space-2xs) var(--kit-space-xs);
  }

  .kit-link-card__title {
    min-width: 0;
    margin: 0;
    font-family: var(--kit-font-heading);
    font-size: var(--kit-text-size-lg);
    line-height: var(--kit-line-height-heading);
    overflow-wrap: anywhere;
  }

  .kit-link-card__link {
    color: var(--kit-text);
    text-decoration: none;
  }

  /* The whole card is pressed: the link's area lies over all of it, its border included. */
  .kit-link-card__link::after {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--kit-control-border-width));
    border-radius: var(--kit-radius-md);
  }

  .kit-link-card__link:focus-visible {
    outline: none;
  }

  .kit-link-card__link:focus-visible::after {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-link-card:hover .kit-link-card__link {
    text-decoration: underline;
  }

  .kit-link-card__description {
    margin: 0;
    color: var(--kit-text-muted);
  }

  .kit-link-card__details {
    min-width: 0;
  }

  .kit-link-card__footer {
    margin-block-start: auto;
    padding-block-start: var(--kit-space-xs);
    color: var(--kit-accent);
    font-weight: var(--kit-font-weight-strong);
  }

  @media (prefers-reduced-motion: reduce) {
    .kit-link-card {
      transition: none;
    }
  }
}
</style>
