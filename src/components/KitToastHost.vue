<script setup lang="ts">
// Where toasts show. The app mounts it once, at its root, and raises a toast with `useToast()`.
// Toasts float at the screen's top edge, above any dialog, each for a few seconds: hovering or
// focusing one holds it, F8 moves focus to them, and a swipe or its Dismiss button closes one.
// They never hide the control with focus: while it lies under one, they move to the screen's
// foot, above a save bar on the page, and back to the top once it lies under one there, or the
// last goes; a control too tall to clear keeps them where they hide less of it. A press on a
// toast leaves an open dialog open. A screen reader hears each toast through Reka's own
// announcer, an open dialog's included: errors and warnings at once, the rest when it next
// pauses. Each tone's icon comes from the `icon` slot, given the tone, from the app's own icon
// set; with none, the kit draws each tone's own shape, so color is never the only cue. An app
// with a fixed bar along the top maps --kit-toast-inset-top to its height, so toasts start
// below it.
import { useTemplateRef } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { ToastProvider, ToastViewport } from 'reka-ui'
import { toastManager } from '../composables/useToast'
import type { KitToastTone } from '../composables/useToast'
import { useToastEdge } from './cover'
import KitAnnouncer from './KitAnnouncer.vue'
import KitToastList from './KitToastList.vue'

defineSlots<{
  icon?: (props: { tone: KitToastTone }) => unknown
}>()

// Reka's viewport hands its class and `$el` to the list that holds the toasts.
const viewport = useTemplateRef<ComponentPublicInstance>('viewport')
const stackClass = useToastEdge(() => {
  const stack: unknown = viewport.value?.$el
  return stack instanceof HTMLElement ? stack : null
})
</script>

<template>
  <ToastProvider :toast-manager="toastManager" label="Notification">
    <KitToastList>
      <template v-if="$slots.icon" #icon="{ tone }"><slot name="icon" :tone="tone" /></template>
    </KitToastList>
    <ToastViewport
      ref="viewport"
      class="kit-toast-stack"
      :class="stackClass"
      label="Notifications ({hotkey})"
    />
  </ToastProvider>
  <!-- Where the kit's own messages (a copy, a move, a save) are read when no modal is open. -->
  <KitAnnouncer />
</template>
