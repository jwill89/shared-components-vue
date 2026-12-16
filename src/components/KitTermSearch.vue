<script setup lang="ts" generic="O extends KitComboboxOption">
// A search made of terms chosen from a list the page finds as a person types, such as an app
// bar's search that collects tags. Each term chosen is a chip inside the box, with its own Remove
// button, and what is typed follows the last one. The list opens once something is typed: the
// page runs the search, from the `search` event with what was typed, and hands back `options`,
// saying `loadingText` while `loading`; the first option of each answer is highlighted, so Enter
// picks it and the box empties for the next term. Enter in an empty box runs the search
// (`submit`), as does the Search button joined to the box's end, once a term is chosen; Backspace
// there removes the last chip. The page's own buttons (a toggle, a Clear) go in the `actions`
// slot, after Search, in the same row, which wraps on a narrow screen.
//
// The model is the list of values chosen, the options' own, so the page reads them as it likes
// (a leading "-" as a term left out). Each option chosen is remembered, so a chip keeps its words
// once the page's answers move on; a value the list has never held, such as one restored from the
// address, is shown as itself. The `chip` slot draws a chip's face and `chipClass` gives a chip
// the page's own class (a category's color); the `option` slot draws an option; the icons come
// from the `search-icon` and `remove-icon` slots, drawn by the kit where the app gives none. It is
// named by a KitFormField, or by `label` where it stands alone.
//
// Given `noSubmit`, the box stands alone, with no Search button, for a picker whose page acts on
// each change to the model (a tag blocked as it is picked, unblocked as its chip is removed), and
// Enter in an empty box does nothing.
//
// There is no list button and no list before anything is typed: an empty box offers no choice,
// so Enter there always runs the search, never picks a term. Each chip's Remove button is drawn
// smaller and pressed over 44 px, its chip drawn a small control's height and the rows set 44 px
// apart, so one row of chips keeps the box a control's height.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxViewport,
} from 'reka-ui'
import { announce } from '../composables/useAnnouncer'
import KitButton from './KitButton.vue'
import KitGlyph from './KitGlyph.vue'
import KitIconButton from './KitIconButton.vue'
import type { KitComboboxOption } from './options'
import { useHighlight } from './highlight'
import type { HighlightRoot } from './highlight'
import { filled } from './slots'

const props = withDefaults(
  defineProps<{
    /** What the page's search found for what was typed, as it hands them back. */
    options: O[]
    id?: string
    /** The ids of the text that describes the box: its error and hint, from KitFormField. */
    describedBy?: string
    invalid?: boolean
    /** The box's name where no KitFormField names it. */
    label?: string
    placeholder?: string
    /** Whether the page's search is running. */
    loading?: boolean
    /** What the list says while the page's search runs. */
    loadingText?: string
    /** What the list says when the search finds nothing. */
    emptyText?: string
    /** The words of the Search button. */
    searchText?: string
    /** Leaves the Search button out, for a picker whose page acts on each change to the model. */
    noSubmit?: boolean
    /** A class of the page's own for a chosen term's chip. */
    chipClass?: (option: O) => string | string[] | undefined
    /** A chip's Remove button's name, given the term's words. */
    removeText?: (label: string) => string
    /** What a screen reader hears as a term is added and removed, given its words. */
    addedText?: (label: string) => string
    removedText?: (label: string) => string
    disabled?: boolean
  }>(),
  {
    id: undefined,
    describedBy: undefined,
    invalid: false,
    label: undefined,
    placeholder: 'Type to search',
    loading: false,
    loadingText: 'Searching…',
    emptyText: 'Nothing matches',
    searchText: 'Search',
    noSubmit: false,
    chipClass: undefined,
    removeText: (label: string) => `Remove ${label}`,
    addedText: (label: string) => `${label} added.`,
    removedText: (label: string) => `${label} removed.`,
    disabled: false,
  },
)

const emit = defineEmits<{
  /** What was typed, for the page's search. */
  search: [text: string]
  /** Run the search: Enter in an empty box, or the Search button; never given `noSubmit`. */
  submit: []
}>()

/** The values chosen, in the order they were chosen. */
const model = defineModel<O['value'][]>({ required: true })

defineSlots<{
  /** A chosen term's face in its chip; its label by default. */
  chip?: (props: { option: O }) => unknown
  /** An option's content in the list; its label by default. */
  option?: (props: { option: O }) => unknown
  /** The page's own buttons, after Search. */
  actions?: () => unknown
  'search-icon'?: () => unknown
  'remove-icon'?: () => unknown
}>()

const groups = computed(() => {
  const byName = new Map<string, O[]>()
  for (const option of props.options) {
    const name = option.group ?? ''
    byName.set(name, [...(byName.get(name) ?? []), option])
  }
  return [...byName].map(([name, options]) => ({ name, options }))
})

// Every option the list has held, by value, so a chip keeps its words after the page's search
// has moved on from it.
const known = new Map<O['value'], O>()
watch(
  () => props.options,
  (options) => {
    for (const option of options) {
      known.set(option.value, option)
    }
  },
  { immediate: true },
)

function optionOf(value: O['value']): O {
  return (
    props.options.find((option) => option.value === value) ??
    known.get(value) ??
    // A value no answer has held, such as one restored from the address, stands for itself.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- vue-tsc reads O as the page's own option type, which a bare value and label are not; ESLint reads O as KitComboboxOption alone
    ({ value, label: String(value) } as O)
  )
}

const chosen = computed(() => model.value.map(optionOf))

const draft = ref('')
const input = useTemplateRef<{ $el: HTMLInputElement }>('input')

// The list is open only while something is typed, so an empty box never offers a choice.
const open = ref(false)

function opened(next: boolean): void {
  open.value = next && draft.value.trim() !== ''
}

// The box names the option highlighted in the open list as its active descendant, tracked as
// KitCombobox does, since Reka's own keeps naming one that has gone, and lets go of it when the
// pointer leaves the box (`highlight.ts`).
const root = useTemplateRef<HighlightRoot>('root')
const { activeDescendant, highlighted, highlightFirst, enterFirst } = useHighlight(root, open)

function typed(text: string): void {
  draft.value = text
  open.value = text.trim() !== ''
  emit('search', text)
  void nextTick(highlightFirst)
}

// Reka highlights the first option only as the list goes from empty to some, so each answer
// that brings other options highlights the first itself, once they are drawn (AGENTS.md, Known
// traps); the same options handed back again leave the highlight where it is.
watch(
  () => props.options.map((option) => option.value),
  (values, before) => {
    const same = values.length === before.length && values.every((v, at) => v === before[at])
    if (open.value && !same) {
      highlightFirst()
    }
  },
  { flush: 'post' },
)

function focusBox(): void {
  input.value?.$el.focus()
}

/** Adds the option picked, empties the box for the next term, and closes the list. */
function pick(event: Event, option: O): void {
  // The root holds no value of its own: the chips are the model.
  event.preventDefault()
  if (!model.value.includes(option.value)) {
    model.value = [...model.value, option.value]
    announce(props.addedText(option.label), 'polite')
  }
  draft.value = ''
  open.value = false
  focusBox()
}

function remove(value: O['value']): void {
  const label = optionOf(value).label
  model.value = model.value.filter((v) => v !== value)
  announce(props.removedText(label), 'polite')
}

/** The Remove button goes with its chip, so the focus goes back to the box. */
function removePressed(value: O['value']): void {
  remove(value)
  focusBox()
}

/**
 * Enter in an empty box runs the search, unless there is none to run (`noSubmit`); with something
 * typed, Reka picks the highlighted option, or the box the first where Reka has none highlighted
 * (`highlight.ts`). It is heard before Reka's (`.capture`), which empties the box as it picks, so a
 * pick is never also read as an Enter in an empty box.
 */
function entered(event: KeyboardEvent): void {
  if (draft.value.trim() !== '') {
    enterFirst(event)
    return
  }
  event.preventDefault()
  if (!props.noSubmit && model.value.length > 0) {
    emit('submit')
  }
}

function backspaced(): void {
  const last = model.value.at(-1)
  if (draft.value === '' && last !== undefined) {
    remove(last)
  }
}
</script>

<template>
  <div class="kit-term-search">
    <div class="kit-term-search__field">
      <ComboboxRoot
        ref="root"
        :open="open"
        :model-value="null"
        class="kit-term-search__root"
        :disabled="disabled"
        ignore-filter
        :reset-search-term-on-blur="false"
        :reset-search-term-on-select="false"
        @update:open="opened"
        @highlight="highlighted"
      >
        <ComboboxAnchor
          class="kit-term-search__box"
          :class="{ 'is-invalid': invalid, 'kit-term-search__box--alone': noSubmit }"
        >
          <span
            v-for="option in chosen"
            :key="option.value"
            class="kit-chip kit-term-search__chip"
            :class="chipClass?.(option)"
          >
            <span class="kit-chip__label">
              <slot name="chip" :option="option">{{ option.label }}</slot>
            </span>
            <KitIconButton
              :label="removeText(option.label)"
              variant="plain"
              size="small"
              :disabled="disabled"
              @click="removePressed(option.value)"
            >
              <slot name="remove-icon"><KitGlyph name="cross" /></slot>
            </KitIconButton>
          </span>
          <ComboboxInput
            :id="id"
            ref="input"
            class="kit-term-search__input"
            :model-value="draft"
            :placeholder="placeholder"
            :aria-label="label"
            :aria-describedby="describedBy"
            :aria-invalid="invalid || undefined"
            :aria-activedescendant="activeDescendant"
            @update:model-value="typed"
            @keydown.enter.capture="entered"
            @keydown.backspace="backspaced"
          />
        </ComboboxAnchor>
        <ComboboxPortal>
          <ComboboxContent class="kit-option-list" position="popper" align="start" :side-offset="4">
            <ComboboxViewport class="kit-option-list__viewport">
              <!-- A list holds only options, so its waiting line is one that can't be chosen,
                   as Reka's empty line is. -->
              <div
                v-if="loading"
                class="kit-option-list__empty"
                role="option"
                aria-selected="false"
                aria-disabled="true"
              >
                {{ loadingText }}
              </div>
              <ComboboxEmpty v-else class="kit-option-list__empty">{{ emptyText }}</ComboboxEmpty>
              <ComboboxGroup
                v-for="group in groups"
                :key="group.name"
                class="kit-option-list__group"
              >
                <ComboboxLabel v-if="group.name" class="kit-option-list__group-label">
                  {{ group.name }}
                </ComboboxLabel>
                <ComboboxItem
                  v-for="option in group.options"
                  :key="option.value"
                  :value="option.value"
                  :text-value="option.label"
                  :disabled="option.disabled"
                  class="kit-option-list__item kit-term-search__option"
                  @select="pick($event, option)"
                >
                  <slot name="option" :option="option">{{ option.label }}</slot>
                </ComboboxItem>
              </ComboboxGroup>
            </ComboboxViewport>
          </ComboboxContent>
        </ComboboxPortal>
      </ComboboxRoot>
      <KitButton
        v-if="!noSubmit"
        variant="primary"
        class="kit-term-search__submit"
        :disabled="disabled || model.length === 0"
        @click="emit('submit')"
      >
        <template #icon>
          <slot name="search-icon"><KitGlyph name="search" /></slot>
        </template>
        {{ searchText }}
      </KitButton>
    </div>
    <div v-if="filled($slots.actions)" class="kit-term-search__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
@layer kit {
  /* The box and its Search button keep together, and the page's buttons follow them on the same
     line where there is room, or on the next where there isn't. */
  .kit-term-search {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--kit-space-xs);
    min-width: 0;
  }

  .kit-term-search__field {
    display: flex;
    flex: 1 1 18rem;
    align-items: stretch;
    min-width: 0;
  }

  .kit-term-search__actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: var(--kit-space-xs);
  }

  /* A row of chips is a small control's height, its Remove buttons reaching a control's height
     over and under it, so the rows are a control's height apart and the box pads its edge by
     half the difference, less its border: one row keeps the box a control's height. */
  .kit-term-search__box {
    --kit-term-search-inset: calc(
      (var(--kit-control-height) - var(--kit-control-height-small)) / 2 -
        var(--kit-control-border-width)
    );

    box-sizing: border-box;
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(var(--kit-control-height) - var(--kit-control-height-small)) var(--kit-space-2xs);
    min-width: 0;
    padding: var(--kit-term-search-inset) 0 var(--kit-term-search-inset) var(--kit-space-2xs);
    border: var(--kit-control-border-width) solid var(--kit-control-border);
    border-start-end-radius: 0;
    border-end-end-radius: 0;
    border-start-start-radius: var(--kit-radius-md);
    border-end-start-radius: var(--kit-radius-md);
    background: var(--kit-field-fill);
    color: var(--kit-text);
  }

  /* With no Search button to join, the box rounds its end as well. */
  .kit-term-search__box--alone {
    border-start-end-radius: var(--kit-radius-md);
    border-end-end-radius: var(--kit-radius-md);
  }

  /* The box draws the ring for the input and its chips' buttons together. */
  .kit-term-search__box:focus-within {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-term-search__box.is-invalid {
    border-color: var(--kit-danger);
    box-shadow: inset 0 0 0 1px var(--kit-danger);
  }

  .kit-term-search__chip {
    block-size: var(--kit-control-height-small);
    padding-inline-start: var(--kit-space-sm);
    font-size: var(--kit-text-size-sm);
  }

  /* The input lies over the box's padding and border above and below, so it is pressed over a
     control's whole height, as KitCombobox's is, and takes the rest of its row. */
  .kit-term-search__input {
    box-sizing: border-box;
    flex: 1 1 6rem;
    min-width: 6rem;
    min-block-size: var(--kit-control-height);
    margin-block: calc(-1 * (var(--kit-term-search-inset) + var(--kit-control-border-width)));
    padding: var(--kit-space-xs) var(--kit-space-sm) var(--kit-space-xs) var(--kit-space-2xs);
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
  }

  .kit-term-search__input::placeholder {
    color: var(--kit-text-muted);
    opacity: 1;
  }

  .kit-term-search__input:focus-visible {
    outline: none;
  }

  .kit-term-search__input:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  /* The Search button is joined to the box's end, as tall as the box. */
  .kit-term-search__submit {
    flex: none;
    margin-inline-start: calc(-1 * var(--kit-control-border-width));
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
}
</style>

<style>
@layer kit {
  /* Reka's root takes no scoped attribute of this component's, so its rule is here: the box
     takes the row the Search button leaves it. */
  .kit-term-search__root {
    display: flex;
    flex: 1;
    min-width: 0;
  }

  /* The list opens at the end of the page, where scoped styles don't reach (AGENTS.md, Known
     traps). An option has no check to make room for: a term chosen leaves the list. */
  .kit-option-list__item.kit-term-search__option {
    padding-inline-start: var(--kit-space-sm);
  }
}
</style>
