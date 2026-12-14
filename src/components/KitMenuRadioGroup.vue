<script setup lang="ts">
// A choice of one inside a KitMenu, such as a theme: KitMenuRadioItems in the default slot, the
// chosen one checked. Its model is the chosen item's value; choosing one closes the menu. It is
// named by `label`, or by the KitMenuLabel above it.
import { DropdownMenuRadioGroup } from 'reka-ui'

defineProps<{
  /** What the choice is, as a screen reader names it: "Theme". */
  label: string
}>()

const model = defineModel<string>({ required: true })

defineSlots<{
  default?: () => unknown
}>()

// Reka's items may hold values of any kind; a KitMenuRadioItem's is always a string.
function choose(value: unknown): void {
  if (typeof value === 'string') {
    model.value = value
  }
}
</script>

<template>
  <DropdownMenuRadioGroup :model-value="model" :aria-label="label" @update:model-value="choose">
    <slot />
  </DropdownMenuRadioGroup>
</template>
