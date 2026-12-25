<script setup lang="ts">
// A page whose models are as narrow as a page's own usually are, each bound to a control that
// takes one of several values. The type check (`tsconfig.vitest.json`, with `strictVModel`) fails
// when a control says it hands back more than it does, and on each `@vue-expect-error` below when
// a binding that can't hold what the control hands back goes unreported. `models.spec.ts` drives
// the same controls, so the types are held to what really comes back.
import { ref } from 'vue'
import KitCheckbox from '../components/KitCheckbox.vue'
import KitCombobox from '../components/KitCombobox.vue'
import KitFileField from '../components/KitFileField.vue'
import KitRadioGroup from '../components/KitRadioGroup.vue'
import KitSegmentedControl from '../components/KitSegmentedControl.vue'
import KitSelect from '../components/KitSelect.vue'
import KitTabs from '../components/KitTabs.vue'
import type { KitChoiceOption, KitComboboxOption, KitSelectOption } from '../components/options'
import type { KitTab } from '../components/tabs'

type Span = 'day' | 'week'

withDefaults(defineProps<{ several?: boolean; mismatched?: boolean }>(), {
  several: false,
  mismatched: false,
})

const spans: KitSelectOption<Span>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
]
const spanOrNone: KitSelectOption<Span | ''>[] = [{ value: '', label: 'Either' }, ...spans]
const found: KitComboboxOption<Span>[] = spans
const answers: KitChoiceOption<Span>[] = spans
const parts: KitTab<Span>[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
]

const select = ref<Span>('day')
const orNone = ref<Span | ''>('')
const combobox = ref<Span>('day')
const cleared = ref<Span | null>('day')
const list = ref<Span[]>(['day'])
const either = ref<Span | Span[]>('day')
const segment = ref<Span>('day')
const segments = ref<Span[]>(['day'])
const radio = ref<Span>('day')
const tab = ref<Span>('day')
const ticked = ref(false)
const files = ref<File[]>([])

defineExpose({ select, combobox, cleared, list, segment, segments, radio, tab, ticked, files })
</script>

<template>
  <main>
    <KitSelect v-model="select" :options="spans" aria-label="Select" />
    <KitSelect v-model="orNone" :options="spanOrNone" aria-label="Or none" />
    <KitCombobox id="one" v-model="combobox" :options="found" />
    <KitCombobox id="clearable" v-model="cleared" :options="found" clearable />
    <KitCombobox id="list" v-model="list" :options="found" multiple />
    <KitCombobox id="either" v-model="either" :options="found" :multiple="several" />
    <KitSegmentedControl id="segment" v-model="segment" :options="spans" />
    <KitSegmentedControl id="segments" v-model="segments" :options="spans" multiple />
    <KitRadioGroup id="radio" v-model="radio" :options="answers" />
    <KitTabs v-model="tab" :tabs="parts" label="Parts" />
    <KitCheckbox id="ticked" v-model="ticked">Ticked</KitCheckbox>
    <KitFileField id="files" v-model="files" />

    <template v-if="mismatched">
      <!-- @vue-expect-error With a choice of none, it hands back an empty string. -->
      <KitSelect v-model="select" :options="spanOrNone" />
      <!-- @vue-expect-error Cleared, it hands back null. -->
      <KitCombobox v-model="combobox" :options="found" clearable />
      <!-- @vue-expect-error Given several, it hands back a list. -->
      <KitCombobox v-model="combobox" :options="found" multiple />
      <!-- @vue-expect-error Given one, it hands back no list. -->
      <KitCombobox v-model="list" :options="found" />
      <!-- @vue-expect-error It may hand back either. -->
      <KitCombobox v-model="combobox" :options="found" :multiple="several" />
      <!-- @vue-expect-error Given several, it hands back a list. -->
      <KitSegmentedControl v-model="segment" :options="spans" multiple />
      <!-- @vue-expect-error Given one, it hands back no list. -->
      <KitSegmentedControl v-model="segments" :options="spans" />
    </template>
  </main>
</template>
