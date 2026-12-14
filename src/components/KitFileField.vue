<script setup lang="ts">
// Files to send, inside a `group` KitFormField, whose caption says what they are for:
// `<KitFileField v-model="pictures" v-bind="field" :accept="pictureKinds" :max-size="10485760" multiple :max-files="8" />`.
// Its value is the files chosen, as a list, which holds one at most unless `multiple`. A button
// opens the device's own file picker, where `capture` asks a phone for its camera; given `drop`,
// the button is drawn as a wide zone that files can also be dropped on, and is still a button,
// so it opens the picker by key or click as well.
//
// Under the button a line says what it takes (the kinds, their size, how many), and the button
// is described by it. A file of a kind it doesn't take, one too large, or more than fit, is
// refused, each in words saying why, which a screen reader hears at once; the rest are added,
// and it hears that too. A choice in a field of one replaces the file there. Each file is listed
// with its size and a Remove button that names it, and, given `previews`, a picture is shown
// small beside it, read into a `data:` address, which a content security policy allows where it
// allows any; removing one moves focus to the next file's Remove, or back to the button.
//
// Every choice that adds files is also an `add` event, with the files added. An app that sends
// each file as it is chosen and keeps its own list binds no model: the field then keeps and lists
// nothing, and counts the files the app holds (`held`) against `maxFiles`. What is already saved
// (`saved`) is listed above the files chosen, each with its picture where it has one and a Remove
// that asks the app to take it out (`removeSaved`); it counts against `maxFiles` too, and a field
// of one shows it until a file is chosen to replace it. While the app sends what was chosen
// (`busy`), its button shows a spinner and it takes no more.
//
// The button's icon comes from the `choose-icon` slot, and every word it writes is the app's to
// change (`words`, over FILE_FIELD_WORDS), so a field that takes pictures can say so.
// The server checks every file again: these checks only save a wasted upload.
import { computed, nextTick, ref, useId, useModel, useTemplateRef, watch } from 'vue'
import KitButton from './KitButton.vue'
import KitSpinner from './KitSpinner.vue'
import { FILE_FIELD_WORDS } from './files'
import type { KitFileFieldWords } from './files'
import { filled } from './slots'
import { announce } from '../composables/useAnnouncer'
import { formatBytes, formatCount, formatList } from '../format'

/**
 * A kind of file the field takes: its `type`, a MIME type ("image/png"), a family of them
 * ("image/*") or a name's ending (".csv"), and its `name` in words, as the field writes it: "PNG".
 */
export interface KitFileKind {
  type: string
  name: string
}

/** A file already saved, which the field lists above those chosen. */
export interface KitSavedFile {
  name: string
  /** Its picture's address, shown small beside its name with `previews`. */
  src?: string
  /** Its size in bytes, where the app knows it. */
  size?: number
}

const props = withDefaults(
  defineProps<{
    /** The files chosen, where the app keeps them here; unbound, the field keeps none. */
    modelValue?: File[]
    id?: string
    /** The caption's id, which names the field: from a `group` KitFormField. */
    labelledBy?: string
    /** The ids of the text that describes the field: its error and hint, from KitFormField. */
    describedBy?: string
    invalid?: boolean
    disabled?: boolean
    /** The kinds of file it takes; any, when none is given. */
    accept?: KitFileKind[]
    /** The most bytes a file may hold. */
    maxSize?: number
    /** Whether it holds several files. */
    multiple?: boolean
    /** The most files it holds, where it holds several, those saved and held among them. */
    maxFiles?: number
    /** Which camera a phone opens for the picker: the one facing the person, or the other. */
    capture?: 'user' | 'environment'
    /** Draws the button as a wide zone files can be dropped on. */
    drop?: boolean
    /** Shows each picture small beside its name. */
    previews?: boolean
    /** The files already saved, listed above those chosen. */
    saved?: KitSavedFile[]
    /** How many files the app holds in a list of its own, where it binds no model. */
    held?: number
    /** Whether the app is sending what was chosen, while which it takes no more. */
    busy?: boolean
    /** The button's words, in place of "Choose a file" or "Choose files". */
    chooseLabel?: string
    /** The words to write in place of the field's own, any or all of them. */
    words?: Partial<KitFileFieldWords>
  }>(),
  {
    modelValue: undefined,
    id: undefined,
    labelledBy: undefined,
    describedBy: undefined,
    invalid: false,
    disabled: false,
    accept: () => [],
    maxSize: Infinity,
    multiple: false,
    maxFiles: Infinity,
    capture: undefined,
    drop: false,
    previews: false,
    saved: () => [],
    held: 0,
    busy: false,
    chooseLabel: undefined,
    words: () => ({}),
  },
)

const emit = defineEmits<{
  'update:modelValue': [files: File[]]
  /** Files chosen or dropped that the field took. */
  add: [files: File[]]
  /** A saved file's Remove was pressed: the app takes it out of `saved`. */
  removeSaved: [file: KitSavedFile, at: number]
}>()

defineSlots<{
  /** The button's icon, before its words. */
  'choose-icon'?: () => unknown
}>()

const model = useModel<string, typeof props, 'modelValue', File[] | undefined, File[]>(
  props,
  'modelValue',
)

const said = computed<KitFileFieldWords>(() => ({ ...FILE_FIELD_WORDS, ...props.words }))

const madeId = useId()
const fieldId = computed(() => props.id ?? madeId)
const limitsId = computed(() => `${fieldId.value}-limits`)
const picker = useTemplateRef<HTMLInputElement>('picker')
const list = useTemplateRef<HTMLElement>('list')

const chosen = computed(() => model.value ?? [])
// A field of one shows what is saved until a file is chosen to replace it.
const shownSaved = computed(() =>
  props.multiple || !chosen.value.length ? props.saved : ([] as KitSavedFile[]),
)

const room = computed(() => (props.multiple ? props.maxFiles : 1))
const kinds = computed(() =>
  formatList(
    props.accept.map((kind) => kind.name),
    'disjunction',
  ),
)

const words = computed(() => {
  if (props.chooseLabel) {
    return props.chooseLabel
  }
  if (props.drop) {
    return props.multiple ? said.value.dropMany : said.value.dropOne
  }
  return props.multiple ? said.value.chooseMany : said.value.chooseOne
})

/** What the field takes, in words: "PNG or JPEG, up to 10 MB each. Up to 8 files." */
const limits = computed(() =>
  said.value.limits({
    kinds: props.accept.length ? kinds.value : '',
    size: Number.isFinite(props.maxSize) ? formatBytes(props.maxSize) : '',
    most: props.multiple && Number.isFinite(props.maxFiles) ? formatCount(props.maxFiles) : '',
    multiple: props.multiple,
  }),
)

/** Why the last files chosen were refused, in words; empty when none was. */
const refused = ref('')

/** Whether a file is of a kind the field takes. */
function takes(file: File): boolean {
  if (!props.accept.length) {
    return true
  }
  const name = file.name.toLowerCase()
  return props.accept.some(({ type }) => {
    const wanted = type.toLowerCase()
    if (wanted.startsWith('.')) {
      return name.endsWith(wanted)
    }
    if (wanted.endsWith('/*')) {
      return file.type.toLowerCase().startsWith(wanted.slice(0, -1))
    }
    return file.type.toLowerCase() === wanted
  })
}

/** Adds what fits of the files chosen or dropped, and says why the rest were refused. */
function add(given: readonly File[]): void {
  if (props.disabled || props.busy || given.length === 0) {
    return
  }
  const reasons: string[] = []
  const fitting: File[] = []
  for (const file of given) {
    if (!takes(file)) {
      reasons.push(said.value.wrongKind(file.name, kinds.value))
    } else if (file.size > props.maxSize) {
      reasons.push(
        said.value.tooLarge(file.name, formatBytes(file.size), formatBytes(props.maxSize)),
      )
    } else {
      fitting.push(file)
    }
  }
  const kept = props.multiple ? chosen.value : []
  const holding = props.multiple ? kept.length + props.saved.length + props.held : 0
  const space = Math.max(room.value - holding, 0)
  const added = fitting.slice(0, space)
  const left = fitting.length - added.length
  if (left > 0) {
    reasons.push(said.value.leftOut(formatCount(room.value), formatCount(left), left))
  }
  refused.value = reasons.join(' ')
  if (added.length) {
    if (model.value) {
      model.value = [...kept, ...added]
    }
    emit('add', added)
    announce(
      said.value.added(
        formatList(
          added.map((file) => file.name),
          'conjunction',
        ),
      ),
      'polite',
    )
  }
}

function choose(): void {
  picker.value?.click()
}

function picked(event: Event): void {
  const input = event.target as HTMLInputElement
  add([...(input.files ?? [])])
  // Emptied, so the same file chosen again is a change the picker reports.
  input.value = ''
}

// Whether files are being dragged over the zone, which shows where they will land.
const dropping = ref(false)

function dragOver(event: DragEvent): void {
  if (props.disabled || props.busy) {
    return
  }
  event.preventDefault()
  dropping.value = true
}

function dragLeave(event: DragEvent): void {
  const zone = event.currentTarget as HTMLElement
  if (!zone.contains(event.relatedTarget as Node | null)) {
    dropping.value = false
  }
}

function dropped(event: DragEvent): void {
  event.preventDefault()
  dropping.value = false
  add([...(event.dataTransfer?.files ?? [])])
}

/** Moves focus to the Remove now at `at`, the last one, or back to the button. */
async function focusAfter(at: number): Promise<void> {
  await nextTick()
  const removes = list.value?.querySelectorAll<HTMLElement>('.kit-file-field__remove') ?? []
  const next = removes[Math.min(at, removes.length - 1)]
  if (next) {
    next.focus()
  } else {
    document.getElementById(`${fieldId.value}-choose`)?.focus()
  }
}

/** Takes a chosen file out, and moves focus to the next file's Remove, or the button. */
async function remove(at: number): Promise<void> {
  const file = chosen.value[at]
  if (!file) {
    return
  }
  model.value = chosen.value.filter((_, index) => index !== at)
  refused.value = ''
  announce(said.value.removed(file.name), 'polite')
  await focusAfter(shownSaved.value.length + at)
}

// The saved file whose Remove was pressed, until the app takes it out of `saved`.
let leaving: { file: KitSavedFile; at: number } | undefined

function removeSaved(at: number): void {
  const file = shownSaved.value[at]
  if (file) {
    leaving = { file, at }
    emit('removeSaved', file, at)
  }
}

// Once the app has taken it out, it is said, and focus moves on as it does from a chosen file.
watch(
  () => props.saved.length,
  async (now, before) => {
    const gone = leaving
    if (gone && now < before) {
      leaving = undefined
      announce(said.value.removed(gone.file.name), 'polite')
      await focusAfter(gone.at)
    }
  },
)

/** A picture's `data:` address, or none where it can't be read. */
function readPicture(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      resolve(typeof reader.result === 'string' ? reader.result : undefined)
    })
    reader.addEventListener('error', () => {
      resolve(undefined)
    })
    reader.readAsDataURL(file)
  })
}

// Each picture chosen, read once while it is shown; a read that a later one overtakes is dropped.
const pictureAddresses = ref(new Map<File, string>())
let reads = 0

watch(
  [chosen, () => props.previews],
  async ([files, previews]) => {
    reads += 1
    const turn = reads
    const shown = previews ? files.filter((file) => file.type.startsWith('image/')) : []
    const read = await Promise.all(
      shown.map(
        async (file) =>
          [file, pictureAddresses.value.get(file) ?? (await readPicture(file))] as const,
      ),
    )
    if (turn === reads) {
      pictureAddresses.value = new Map(
        read.filter((pair): pair is readonly [File, string] => pair[1] !== undefined),
      )
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    :id="fieldId"
    role="group"
    class="kit-file-field"
    :class="{ 'is-invalid': invalid }"
    :aria-labelledby="labelledBy"
    :aria-describedby="describedBy"
  >
    <input
      ref="picker"
      type="file"
      hidden
      :aria-label="words"
      :accept="accept.map((kind) => kind.type).join(',') || undefined"
      :multiple="multiple"
      :capture="capture"
      @change="picked"
    />
    <button
      v-if="drop"
      :id="`${fieldId}-choose`"
      type="button"
      class="kit-file-field__zone"
      :class="{ 'is-dropping': dropping }"
      :disabled="disabled || busy"
      :aria-busy="busy || undefined"
      :aria-describedby="limits ? limitsId : undefined"
      @click="choose"
      @dragenter="dragOver"
      @dragover="dragOver"
      @dragleave="dragLeave"
      @drop="dropped"
    >
      <KitSpinner v-if="busy" />
      <span
        v-else-if="filled($slots['choose-icon'])"
        class="kit-file-field__icon"
        aria-hidden="true"
      >
        <slot name="choose-icon" />
      </span>
      {{ words }}
    </button>
    <KitButton
      v-else
      :id="`${fieldId}-choose`"
      class="kit-file-field__choose"
      :disabled="disabled"
      :loading="busy"
      :aria-describedby="limits ? limitsId : undefined"
      @click="choose"
    >
      <template v-if="filled($slots['choose-icon'])" #icon><slot name="choose-icon" /></template>
      {{ words }}
    </KitButton>
    <p v-if="limits" :id="limitsId" class="kit-file-field__limits">{{ limits }}</p>
    <p class="kit-file-field__refused" role="alert">{{ refused }}</p>
    <ul v-if="shownSaved.length || chosen.length" ref="list" class="kit-file-field__files">
      <li
        v-for="(file, at) in shownSaved"
        :key="`saved-${file.name}-${String(at)}`"
        class="kit-file-field__file"
      >
        <img v-if="previews && file.src" :src="file.src" alt="" class="kit-file-field__preview" />
        <span class="kit-file-field__name">{{ file.name }}</span>
        <span v-if="file.size !== undefined" class="kit-file-field__size">
          {{ formatBytes(file.size) }}
        </span>
        <KitButton variant="plain" class="kit-file-field__remove" @click="removeSaved(at)">
          {{ said.remove }}<span class="kit-file-field__hidden">{{ ` ${file.name}` }}</span>
        </KitButton>
      </li>
      <li
        v-for="(file, at) in chosen"
        :key="`${file.name}-${String(at)}`"
        class="kit-file-field__file"
      >
        <img
          v-if="pictureAddresses.get(file)"
          :src="pictureAddresses.get(file)"
          alt=""
          class="kit-file-field__preview"
        />
        <span class="kit-file-field__name">{{ file.name }}</span>
        <span class="kit-file-field__size">{{ formatBytes(file.size) }}</span>
        <KitButton variant="plain" class="kit-file-field__remove" @click="remove(at)">
          {{ said.remove }}<span class="kit-file-field__hidden">{{ ` ${file.name}` }}</span>
        </KitButton>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/*
 * The zone is a button as wide as the field, its edge dashed so it reads as a place to drop
 * something. A hover takes a plain button's 6% wash of the text color; files held over it take
 * the 12% of the accent an open list's highlighted option takes, with a solid accent edge, each
 * of which contrast.ts measures.
 */
@layer kit {
  .kit-file-field {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--kit-space-xs);
    min-width: 0;
  }

  .kit-file-field__zone {
    box-sizing: border-box;
    display: flex;
    gap: var(--kit-space-xs);
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 6rem;
    padding: var(--kit-space-md);
    border: 2px dashed var(--kit-control-border);
    border-radius: var(--kit-radius-md);
    background: var(--kit-surface-raised);
    color: var(--kit-text);
    font: inherit;
    font-weight: var(--kit-font-weight-strong);
    text-align: center;
    cursor: pointer;
    transition: background-color var(--kit-duration-quick) ease;
  }

  .kit-file-field__icon {
    display: inline-flex;
    flex: none;
  }

  .kit-file-field__zone:focus-visible {
    outline: var(--kit-focus-ring-width) solid var(--kit-focus-ring);
    outline-offset: var(--kit-focus-ring-offset);
  }

  .kit-file-field__zone:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  /* Busy, it shows the wait as a loading button does. */
  .kit-file-field__zone[aria-busy='true'] {
    cursor: progress;
  }

  .kit-file-field__zone:hover:not(:disabled) {
    background: color-mix(in srgb, var(--kit-surface-raised) 94%, var(--kit-text));
  }

  .kit-file-field__zone.is-dropping {
    border-style: solid;
    border-color: var(--kit-accent);
    background: color-mix(in srgb, var(--kit-surface-raised) 88%, var(--kit-accent));
  }

  .kit-file-field.is-invalid .kit-file-field__zone {
    border-color: var(--kit-danger);
  }

  .kit-file-field__limits,
  .kit-file-field__refused {
    max-width: var(--kit-measure-prose);
    margin: 0;
    font-size: var(--kit-text-size-sm);
  }

  .kit-file-field__limits {
    color: var(--kit-text-muted);
  }

  .kit-file-field__refused {
    color: var(--kit-danger);
  }

  .kit-file-field__refused:empty {
    display: none;
  }

  .kit-file-field__files {
    display: grid;
    gap: var(--kit-space-2xs);
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .kit-file-field__file {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--kit-space-xs);
  }

  .kit-file-field__preview {
    grid-column: 1;
    width: 3rem;
    height: 3rem;
    border-radius: var(--kit-radius-sm);
    object-fit: cover;
  }

  .kit-file-field__name {
    grid-column: 2;
    overflow-wrap: anywhere;
  }

  .kit-file-field__size {
    color: var(--kit-text-muted);
    font-size: var(--kit-text-size-sm);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* Read by a screen reader with the Remove it follows, never shown: the row says which file. */
  .kit-file-field__hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (prefers-reduced-motion: reduce) {
    .kit-file-field__zone {
      transition: none;
    }
  }
}
</style>
