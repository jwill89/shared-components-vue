<script setup lang="ts">
// A number box with a button either side to step it, inside a KitFormField. The arrow keys
// step it too, Page Up and Page Down by ten steps, and Home and End jump to `min` and `max`.
// An empty box is undefined. The step buttons stay out of the tab order, since the keys do
// their work, and read as "Decrease" and "Increase"; their icons are the `decrease` and
// `increase` slots, a drawn minus and plus by default. The number is written in the locale
// Reka UI's ConfigProvider sets, where the app mounts one, grouped by thousands unless
// `formatOptions` says otherwise: `{ useGrouping: false }` for a year or an id,
// `{ style: 'percent' }` or a currency for an amount. A typed number is held to the nearest step,
// unless `formatOptions` gives it a `maximumFractionDigits` finer than the step: then it keeps
// those decimals, and the step is only how far the buttons and keys move it.
import { computed } from 'vue'
import {
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
} from 'reka-ui'
import { splitAttrs } from './attrs'

const props = withDefaults(
  defineProps<{
    id?: string
    /** The ids of the text that describes the box: its error and hint, from KitFormField. */
    describedBy?: string
    /** The ids of what names it, where no label's `for` reaches it: a heading, a column's. */
    labelledBy?: string
    invalid?: boolean
    min?: number
    max?: number
    /** How far the buttons and keys move it, and what a typed number is held to (see above). */
    step?: number
    disabled?: boolean
    /** How the number is written, as Intl.NumberFormat takes it. */
    formatOptions?: Intl.NumberFormatOptions
  }>(),
  {
    id: undefined,
    describedBy: undefined,
    labelledBy: undefined,
    invalid: false,
    min: undefined,
    max: undefined,
    step: 1,
    disabled: false,
    formatOptions: undefined,
  },
)

// The number box takes the attributes an app gives (an `aria-label`); the row, its class and style.
defineOptions({ inheritAttrs: false })
const { outer, inner } = splitAttrs()

const model = defineModel<number | undefined>()

/** Whether a typed number is held to the step: not where it may have more decimals than the step. */
const snaps = computed(() => {
  const digits = props.formatOptions?.maximumFractionDigits
  if (digits === undefined) {
    return true
  }
  // A percentage is written a hundredfold, so its number has two decimals more than are shown.
  const decimals = digits + (props.formatOptions?.style === 'percent' ? 2 : 0)
  return decimals === 0 || Number(props.step.toFixed(Math.min(decimals - 1, 100))) !== props.step
})

defineSlots<{
  decrease?: () => unknown
  increase?: () => unknown
}>()
</script>

<template>
  <NumberFieldRoot
    :id="id"
    v-bind="outer"
    v-model="model"
    class="kit-number-field"
    :class="{ 'is-invalid': invalid }"
    :min="min"
    :max="max"
    :step="step"
    :step-snapping="snaps"
    :disabled="disabled"
    :format-options="formatOptions"
  >
    <NumberFieldDecrement class="kit-number-field__step">
      <slot name="decrease"><span aria-hidden="true">−</span></slot>
    </NumberFieldDecrement>
    <NumberFieldInput
      v-bind="inner"
      class="kit-number-field__input"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid || undefined"
    />
    <NumberFieldIncrement class="kit-number-field__step">
      <slot name="increase"><span aria-hidden="true">+</span></slot>
    </NumberFieldIncrement>
  </NumberFieldRoot>
</template>

<style scoped>
@layer kit {
  .kit-number-field {
    box-sizing: border-box;
    display: flex;
    width: 100%;
    max-width: var(--kit-width-number-field);
    min-width: 0;
    min-height: var(--kit-control-height);
    border: var(--kit-control-border-width) solid var(--kit-control-border);
    border-radius: var(--kit-radius-md);
    background: var(--kit-field-fill);
    color: var(--kit-text);
  }

  /* The ring goes round the whole box, buttons and all, while the number has focus. */
  .kit-number-field:focus-within {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-number-field.is-invalid {
    border-color: var(--kit-danger);
    box-shadow: inset 0 0 0 1px var(--kit-danger);
  }

  .kit-number-field[data-disabled] {
    opacity: 0.6;
  }

  /* The number and its buttons lie over the box's top and bottom, so each is pressed over the
     field's whole height. A button's fill stops at the box's edge, its own edge clear over it. */
  .kit-number-field__input {
    box-sizing: border-box;
    flex: 1;
    width: 100%;
    min-width: 0;
    margin-block: calc(-1 * var(--kit-control-border-width));
    padding: var(--kit-space-xs);
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .kit-number-field__input:focus {
    outline: none;
  }

  .kit-number-field__step {
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--kit-control-height);
    margin-block: calc(-1 * var(--kit-control-border-width));
    padding: 0;
    border: var(--kit-control-border-width) solid transparent;
    border-inline-width: 0;
    background: var(--kit-surface-sunken);
    background-clip: padding-box;
    color: inherit;
    font: inherit;
    font-size: var(--kit-text-size-lg);
    line-height: 1;
    cursor: pointer;
  }

  .kit-number-field__step:first-child {
    border-start-start-radius: var(--kit-radius-md);
    border-end-start-radius: var(--kit-radius-md);
  }

  .kit-number-field__step:last-child {
    border-start-end-radius: var(--kit-radius-md);
    border-end-end-radius: var(--kit-radius-md);
  }

  .kit-number-field__step:disabled {
    cursor: not-allowed;
  }
}
</style>
