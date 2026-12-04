<script setup lang="ts">
// A rating of one star up to `max`, inside a `group` KitFormField, whose caption names it:
// `<KitRating v-model="rating" v-bind="field" />`. Its value is the stars given, and 0 for none.
//
// It is a radio group: "No rating" first, a radio answer as KitRadioGroup draws one, then a star
// for each step, each named in words ("3 stars") and pressed over 44 px. The group is one stop
// for Tab, on the answer chosen; the arrow keys move between the answers and choose the one they
// reach, as KitRadioGroup's do. The stars up to the one chosen are filled in the accent and the
// rest only outlined, so a rating never rests on color alone, and the "No rating" ring holds a dot
// while none is given. An app's own star goes in the `star` slot, told whether it is lit.
import { computed, useId } from 'vue'
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import KitGlyph from './KitGlyph.vue'
import { afterArrow } from './radios'

const props = withDefaults(
  defineProps<{
    id?: string
    /** The caption's id, which names the group: from a `group` KitFormField. */
    labelledBy?: string
    /** The ids of the text that describes the group: its error and hint, from KitFormField. */
    describedBy?: string
    invalid?: boolean
    disabled?: boolean
    /** The most stars a rating gives. */
    max?: number
    /** The words of the answer that gives no rating. */
    noneLabel?: string
    /** A star's name in words, as a screen reader says it: "3 stars". */
    starLabel?: (stars: number) => string
  }>(),
  {
    id: undefined,
    labelledBy: undefined,
    describedBy: undefined,
    invalid: false,
    disabled: false,
    max: 5,
    noneLabel: 'No rating',
    starLabel: (stars: number) => (stars === 1 ? '1 star' : `${String(stars)} stars`),
  },
)

defineSlots<{
  /** An app's own star, in place of the kit's, filled while `lit`. */
  star?: (props: { lit: boolean; stars: number }) => unknown
}>()

const model = defineModel<number>({ required: true })

const madeId = useId()
const groupId = computed(() => props.id ?? madeId)
const steps = computed(() => Array.from({ length: props.max }, (_, at) => at + 1))

/** Each answer's id, from the stars it gives. */
function answerId(stars: number): string {
  return `${groupId.value}-${String(stars)}`
}

// After an arrow key, the answer focus reached is chosen by the group itself (`afterArrow`).
function arrowed(event: KeyboardEvent): void {
  if (props.disabled) {
    return
  }
  afterArrow(event, (focused) => {
    const stars = [0, ...steps.value].find((candidate) => answerId(candidate) === focused)
    if (stars !== undefined) {
      model.value = stars
    }
  })
}

/** Takes an answer Reka hands back only when it is a rating this one gives. */
function choose(value: unknown): void {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= props.max) {
    model.value = value
  }
}
</script>

<template>
  <RadioGroupRoot
    :id="groupId"
    :model-value="model"
    :disabled="disabled"
    class="kit-rating"
    :class="{ 'is-disabled': disabled }"
    :aria-labelledby="labelledBy"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    @update:model-value="choose"
    @keydown="arrowed"
  >
    <div class="kit-radio kit-rating__none">
      <RadioGroupItem
        :id="answerId(0)"
        :value="0"
        class="kit-radio__ring"
        :aria-labelledby="`${answerId(0)}-label`"
      >
        <RadioGroupIndicator class="kit-radio__dot" />
      </RadioGroupItem>
      <label :id="`${answerId(0)}-label`" :for="answerId(0)" class="kit-radio__label">
        {{ noneLabel }}
      </label>
    </div>
    <div class="kit-rating__stars">
      <!-- Named by its words, hidden but for a screen reader: the star itself says it to the eye. -->
      <RadioGroupItem
        v-for="stars in steps"
        :id="answerId(stars)"
        :key="stars"
        :value="stars"
        class="kit-rating__star"
        :class="{ 'is-lit': stars <= model }"
        :aria-labelledby="`${answerId(stars)}-label`"
      >
        <slot name="star" :lit="stars <= model" :stars="stars">
          <KitGlyph :name="stars <= model ? 'star' : 'star-outline'" />
        </slot>
        <span :id="`${answerId(stars)}-label`" class="kit-rating__words">
          {{ starLabel(stars) }}
        </span>
      </RadioGroupItem>
    </div>
  </RadioGroupRoot>
</template>

<style scoped>
/*
 * "No rating" beside the stars, wrapping under them where the line is short. Each star is a
 * touch target's size with the star drawn inside it: lit, filled in the accent; not, outlined
 * in the controls' border color, which takes the accent on hover.
 */
@layer kit {
  .kit-rating {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--kit-space-lg);
    min-width: 0;
  }

  .kit-rating__stars {
    display: flex;
  }

  .kit-rating__star {
    position: relative;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--kit-control-height);
    height: var(--kit-control-height);
    padding: 0;
    border: 0;
    border-radius: var(--kit-radius-md);
    background: none;
    color: var(--kit-control-border);
    font: inherit;
    font-size: 1.5rem;
    cursor: pointer;
  }

  /* Over its neighbors, which would otherwise be drawn across its ring. */
  .kit-rating__star:focus-visible {
    z-index: 1;
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-rating__star:disabled {
    cursor: not-allowed;
  }

  .kit-rating__star.is-lit,
  .kit-rating__star:hover:not(:disabled) {
    color: var(--kit-accent);
  }

  .kit-rating[aria-invalid='true'] .kit-rating__star:not(.is-lit, :hover) {
    color: var(--kit-danger);
  }

  .kit-rating.is-disabled {
    opacity: 0.6;
  }

  .kit-rating__words {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
