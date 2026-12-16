<script setup lang="ts">
// The one panel a page's content sits in: a raised surface with an optional heading (a
// section named by it), a line under the heading, buttons at the heading's end, and a footer
// set apart by a rule. Panels sit under the page's h1, so their headings are h2 unless one
// nests in another, which takes `level` 3. As on the page header, the `help` slot takes a
// KitHelpTip beside the heading, the `icon` slot an icon before it, and `eyebrow` a short line
// over it.
//
// A panel that holds a group of a form's fields ("The book", "This edition") is a `fieldset`,
// which a screen reader names as it goes into any field in it. It is named by its heading, as a
// section is, rather than by a legend: a legend must be the fieldset's first child, so it couldn't
// sit in the header beside the help and the actions, and the heading is still found by a screen
// reader's list of headings. Its line under the heading describes the group, read with its name.
// A fieldset panel takes a title, since a group nobody names says nothing of its fields.
import { useId } from 'vue'
import { filled } from './slots'

withDefaults(
  defineProps<{
    title?: string
    description?: string
    /** The heading's level: 2, or 3 for a panel inside a panel or a dialog. */
    level?: 2 | 3
    /** A short line over the heading: the kind of thing the panel holds. */
    eyebrow?: string
    /** Whether the panel is a group of a form's fields, a fieldset named by its heading. */
    fieldset?: boolean
  }>(),
  { title: undefined, description: undefined, level: 2, eyebrow: undefined, fieldset: false },
)

defineSlots<{
  default?: () => unknown
  /** Buttons at the heading's end. */
  actions?: () => unknown
  footer?: () => unknown
  /** A KitHelpTip beside the heading. */
  help?: () => unknown
  /** An icon before the heading, from the app's own set. */
  icon?: () => unknown
}>()

const headingId = useId()
const descriptionId = useId()
</script>

<template>
  <component
    :is="fieldset ? 'fieldset' : 'section'"
    class="kit-page-panel"
    :class="{ 'kit-page-panel--fieldset': fieldset }"
    :aria-labelledby="title ? headingId : undefined"
    :aria-describedby="fieldset && description ? descriptionId : undefined"
  >
    <header v-if="title || filled($slots.actions)" class="kit-page-panel__header">
      <div class="kit-page-panel__words">
        <p v-if="eyebrow && title" class="kit-page-panel__eyebrow">{{ eyebrow }}</p>
        <div v-if="title" class="kit-page-panel__heading">
          <span v-if="filled($slots.icon)" class="kit-page-panel__icon" aria-hidden="true">
            <slot name="icon" />
          </span>
          <component :is="`h${String(level)}`" :id="headingId" class="kit-page-panel__title">
            {{ title }}
          </component>
          <span v-if="filled($slots.help)" class="kit-page-panel__help"><slot name="help" /></span>
        </div>
        <p v-if="description" :id="descriptionId" class="kit-page-panel__description">
          {{ description }}
        </p>
      </div>
      <div v-if="filled($slots.actions)" class="kit-page-panel__actions">
        <slot name="actions" />
      </div>
    </header>
    <div v-if="filled($slots.default)" class="kit-page-panel__body"><slot /></div>
    <footer v-if="filled($slots.footer)" class="kit-page-panel__footer">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
@layer kit {
  .kit-page-panel {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--kit-space-md);
    min-width: 0;
    padding: var(--kit-space-lg);
    border: var(--kit-control-border-width) solid var(--kit-hairline);
    border-radius: var(--kit-radius-md);
    background: var(--kit-surface-raised);
    color: var(--kit-text);
  }

  /* A fieldset draws as a section does: the browser's own margin and its width at the widest
     field go, as `min-width` above takes the second. */
  .kit-page-panel--fieldset {
    margin: 0;
  }

  .kit-page-panel__header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--kit-space-sm);
  }

  .kit-page-panel__words {
    min-width: 0;
  }

  .kit-page-panel__eyebrow {
    margin: 0 0 var(--kit-space-2xs);
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-weight: var(--kit-font-weight-strong);
  }

  .kit-page-panel__heading {
    display: flex;
    align-items: center;
    gap: var(--kit-space-xs);
  }

  .kit-page-panel__icon,
  .kit-page-panel__help {
    display: inline-flex;
    flex: none;
  }

  /* The title is in the highlight, the color that sets a part apart, as a fold's heading is. */
  .kit-page-panel__title {
    min-width: 0;
    margin: 0;
    color: var(--kit-highlight);
    font-family: var(--kit-font-heading);
    font-size: var(--kit-text-size-lg);
    line-height: var(--kit-line-height-heading);
  }

  .kit-page-panel__description {
    max-width: var(--kit-measure-prose);
    margin: var(--kit-space-2xs) 0 0;
    color: var(--kit-text-muted);
  }

  .kit-page-panel__actions,
  .kit-page-panel__footer {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kit-space-xs);
  }

  .kit-page-panel__body {
    min-width: 0;
  }

  .kit-page-panel__footer {
    justify-content: flex-end;
    padding-block-start: var(--kit-space-md);
    border-block-start: var(--kit-control-border-width) solid var(--kit-hairline);
  }

  /* On a phone the panel gives its padding back to the content. */
  @media (width < 40rem) {
    .kit-page-panel {
      padding: var(--kit-space-md);
    }
  }
}
</style>
