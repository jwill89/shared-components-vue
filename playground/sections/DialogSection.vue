<script setup lang="ts">
// KitDialog as a plain panel, as a form (with a date, whose parts let Escape close it), and wide,
// and one that asks a question from inside it;
// KitConfirmDialog asked through confirm(), and used itself to show its action running.
import { ref } from 'vue'
import {
  KitPagePanel,
  KitButton,
  KitConfirmDialog,
  KitDatePicker,
  KitDialog,
  KitFormField,
  KitTextField,
  KitTextarea,
  confirm,
  useToast,
} from '@jwill89/shared-components-vue'

const toast = useToast()

const title = ref('')
const boughtOn = ref('')
const titleError = ref<string>()
const saving = ref(false)
const adding = ref(false)
const lastAnswer = ref('Nothing asked yet.')

/** The form's save: it says what is missing, or waits a moment as a server would and closes. */
async function addBook(): Promise<void> {
  if (title.value.trim() === '') {
    titleError.value = 'A book needs a title.'
    return
  }
  titleError.value = undefined
  saving.value = true
  await new Promise((resolve) => setTimeout(resolve, 600))
  saving.value = false
  adding.value = false
  lastAnswer.value = `Added “${title.value}”.`
  title.value = ''
  boughtOn.value = ''
}

async function deleteShelf(): Promise<void> {
  const yes = await confirm({
    title: 'Delete this shelf?',
    message: 'Its 12 books go back to unshelved. This can’t be undone.',
    confirmLabel: 'Delete the shelf',
    danger: true,
  })
  lastAnswer.value = yes ? 'The shelf was deleted.' : 'The shelf was kept.'
}

// Mounted only while it is open, so after KitConfirmHost, as a page's dialog is in an app whose
// pages load after its root: the question asked from it must still open over it.
const weeding = ref(false)

async function discardWorn(): Promise<void> {
  const yes = await confirm({
    title: 'Discard the worn copies?',
    message: 'The 2 copies marked worn leave the shelf. This can’t be undone.',
    confirmLabel: 'Discard them',
    danger: true,
  })
  if (yes) {
    weeding.value = false
  }
  lastAnswer.value = yes ? 'The worn copies were discarded.' : 'The worn copies were kept.'
}

const emptying = ref(false)
const emptyBusy = ref(false)

async function emptyBin(): Promise<void> {
  emptyBusy.value = true
  await new Promise((resolve) => setTimeout(resolve, 800))
  emptyBusy.value = false
  emptying.value = false
  lastAnswer.value = 'The bin was emptied.'
}
</script>

<template>
  <KitPagePanel id="dialogs" class="playground-section" title="Dialogs">
    <h3 class="playground-heading">KitDialog</h3>
    <p class="playground-note">
      A panel, a form that says what is missing and waits while it saves, a wide one, and one that
      asks a question from inside it.
    </p>
    <div class="playground-row">
      <KitDialog title="About this shelf" description="Where the books on it came from.">
        <template #trigger><KitButton>About this shelf</KitButton></template>
        <p>Most of these were bought second-hand in 2019, and a few were gifts.</p>
        <template #footer>
          <KitButton @click="toast.success('Copied the shelf’s link')">
            Copy the shelf’s link
          </KitButton>
        </template>
      </KitDialog>

      <KitDialog
        v-model:open="adding"
        title="Add a book"
        description="Only the title is needed now; the rest can follow."
        submit-label="Add the book"
        :busy="saving"
        @submit="addBook"
      >
        <template #trigger><KitButton variant="primary">Add a book</KitButton></template>
        <KitFormField v-slot="field" label="Title" :error="titleError" required>
          <KitTextField v-model="title" v-bind="field" autocomplete="off" />
        </KitFormField>
        <KitFormField v-slot="field" label="Bought on" group>
          <KitDatePicker v-model="boughtOn" v-bind="field" />
        </KitFormField>
      </KitDialog>

      <KitDialog title="Edit the notes" wide submit-label="Save the notes">
        <template #trigger><KitButton>Edit the notes (wide)</KitButton></template>
        <KitFormField v-slot="field" label="Notes">
          <KitTextarea model-value="" v-bind="field" :rows="8" />
        </KitFormField>
      </KitDialog>

      <KitButton @click="weeding = true">Weed the shelf</KitButton>
      <KitDialog v-if="weeding" v-model:open="weeding" title="Weed the shelf">
        <p>
          Two copies are marked worn: a paperback with a split spine, and a water-stained atlas.
        </p>
        <template #footer>
          <KitButton variant="danger" @click="discardWorn">Discard the worn copies</KitButton>
        </template>
      </KitDialog>
    </div>

    <h3 class="playground-heading">KitConfirmDialog</h3>
    <p class="playground-note">Asked through confirm(), and used itself while its action runs.</p>
    <div class="playground-row">
      <KitButton variant="danger" @click="deleteShelf">Delete the shelf</KitButton>
      <KitButton @click="emptying = true">Empty the bin</KitButton>
      <KitConfirmDialog
        v-model:open="emptying"
        title="Empty the bin?"
        message="The 3 books in it are gone for good."
        confirm-label="Empty it"
        danger
        :busy="emptyBusy"
        @confirm="emptyBin"
      />
    </div>
    <p class="playground-note" role="status">{{ lastAnswer }}</p>
  </KitPagePanel>
</template>
