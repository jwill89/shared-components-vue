<script setup lang="ts" generic="T extends string | number">
// One answer of several, each with its words and a hint under them where it needs one, inside a
// `group` KitFormField, whose caption asks the question:
// `<KitRadioGroup v-model="reason" v-bind="field" :options="reasons" />`. Options with a `group`
// gather under that heading, each heading a group of its own that names the answers in it.
//
// The group is one stop for Tab, on the answer chosen or the first; the arrow keys move between
// answers and choose the one they reach, as a group of radio buttons does, and a click on an
// answer's words chooses it. It may start with nothing chosen, until the person answers. Chosen,
// an answer's ring holds a dot, so its state never rests on color alone. A choice of two to five
// short options, always in view, is a KitSegmentedControl; a longer list, a KitSelect.
import { computed, useId, useModel } from 'vue'
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { byHeading } from './options'
import { afterArrow } from './radios'
import type { KitChoiceOption } from './options'

const props = withDefaults(
  defineProps<{
    /** The answer chosen, or null until there is one. */
    modelValue: T | null
    options: KitChoiceOption<T>[]
    id?: string
    /** The caption's id, which names the group: from a `group` KitFormField. */
    labelledBy?: string
    /** The ids of the text that describes the group: its error and hint, from KitFormField. */
    describedBy?: string
    invalid?: boolean
    disabled?: boolean
    /** Lays the answers out side by side, as many to a line as fit, for short words. */
    inline?: boolean
  }>(),
  {
    id: undefined,
    labelledBy: undefined,
    describedBy: undefined,
    invalid: false,
    disabled: false,
    inline: false,
  },
)

// It may start at null, but once answered it always holds an answer.
defineEmits<{ 'update:modelValue': [value: T] }>()

const model = useModel<string, typeof props, 'modelValue', T | null, T>(props, 'modelValue')

const madeId = useId()
const groupId = computed(() => props.id ?? madeId)
const runs = computed(() => byHeading(props.options))

/** Each answer's id, from where it stands in the options. */
function answerId(option: KitChoiceOption<T>): string {
  return `${groupId.value}-${String(props.options.indexOf(option))}`
}

// After an arrow key, the answer focus reached is chosen by the group itself (`afterArrow`).
function arrowed(event: KeyboardEvent): void {
  if (props.disabled) {
    return
  }
  afterArrow(event, (focused) => {
    const option = props.options.find((candidate) => answerId(candidate) === focused)
    if (option && !option.disabled) {
      model.value = option.value
    }
  })
}

/** Takes an answer Reka hands back only when it is one of the options. */
function choose(value: unknown): void {
  const option = props.options.find((candidate) => candidate.value === value)
  if (option) {
    model.value = option.value
  }
}
</script>

<template>
  <RadioGroupRoot
    :id="groupId"
    :model-value="model ?? undefined"
    :disabled="disabled"
    class="kit-choice-group"
    :class="{ 'is-inline': inline }"
    :aria-labelledby="labelledBy"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    @update:model-value="choose"
    @keydown="arrowed"
  >
    <!-- A run under a heading is a group of its own, named by it; a run under none is only the
         box its answers are laid out in. -->
    <div
      v-for="(run, at) in runs"
      :key="run.heading ?? ''"
      :role="run.heading ? 'group' : undefined"
      class="kit-choice-group__run"
      :aria-labelledby="run.heading ? `${groupId}-heading-${String(at)}` : undefined"
    >
      <span
        v-if="run.heading"
        :id="`${groupId}-heading-${String(at)}`"
        class="kit-choice-group__heading"
      >
        {{ run.heading }}
      </span>
      <div class="kit-choice-group__options">
        <div
          v-for="option in run.options"
          :key="option.value"
          class="kit-radio"
          :class="{ 'is-disabled': disabled || option.disabled }"
        >
          <!-- Named by its words, live: Reka names an answer by its label's text as it first
                 stood. -->
          <RadioGroupItem
            :id="answerId(option)"
            :value="option.value"
            :disabled="option.disabled"
            class="kit-radio__ring"
            :aria-labelledby="`${answerId(option)}-label`"
            :aria-describedby="option.hint ? `${answerId(option)}-hint` : undefined"
          >
            <RadioGroupIndicator class="kit-radio__dot" />
          </RadioGroupItem>
          <label :id="`${answerId(option)}-label`" :for="answerId(option)" class="kit-radio__label">
            {{ option.label }}
          </label>
          <p v-if="option.hint" :id="`${answerId(option)}-hint`" class="kit-radio__hint">
            {{ option.hint }}
          </p>
        </div>
      </div>
    </div>
  </RadioGroupRoot>
</template>
