# shared-components-vue

Vue 3 components for jwill89's front ends, built on [Reka UI](https://reka-ui.com)'s headless primitives and styled only through design tokens, so each app keeps its own look. Reka UI supplies the roles, keyboard handling and focus management; each kit component adds a visible focus ring, 44 px touch targets and reduced-motion handling. The kit draws no color of its own: each app sets every color, and holds the pairs the kit names to WCAG AAA contrast in them.

The kit has the buttons, the spinner, the form field and its text, number, tag, date and color fields, the dialog with its confirm form, the drawer, and the toast; the page header and panel, the breadcrumbs, the tabs, the alert, and the empty, failed and loading states; the select, the combobox, the search made of terms, the switch and the segmented control; the tooltip, the popover and help tip, the menu, the loading overlay, the lightbox and the Turnstile widget; the data table, with rows that open, filters, groups, a CSV, column widths and cards, and its pagination; the Markdown editor, with a dialect for Discord and its Markdown shown in place, and the Discord preview; the embed editor and the embed and message previews; the checkbox and radio groups, the rating in stars, the badge, the description list, the disclosure and accordion, the file field, the slider, the progress bar, the copy button and the skip link; the list of links, the card that is one link, the dialog's widths and age check, `ask()`, a toast's Undo, the buttons' sizes and links, and the lightbox opened from anywhere, which zooms under a pinch; the time field, a date with its time and the date range, the reorderable list and grid, the save bar and leave guard, and passkeys; an extension's tools in the editor and a message's link buttons; the ways it writes a size, a count and a day; and the color pairs an app measures its own colors with. [CHANGELOG.md](CHANGELOG.md) lists what each release brought, and [PLAN.md](https://github.com/jwill89/shared-components-vue/blob/main/PLAN.md) the rest and the order they come in.

## Using it in an app

Install the package a release carries, by its URL. It is already built, so nothing builds or runs on install, and the lockfile pins its hash:

```bash
npm install https://github.com/jwill89/shared-components-vue/releases/download/v0.32.0/jwill89-shared-components-vue-0.32.0.tgz
```

To take a later release, install its file the same way.

Import the stylesheet once, before the app's own styles:

```ts
// main.ts
import '@jwill89/shared-components-vue/style.css'
```

The package marks only its CSS as having side effects, so the components arrive unstyled without this line.

### Your own base styles

The kit's styles sit in the `kit` cascade layer, and a rule outside any layer beats every layered rule, whatever its selector. That is what lets an app's own classes restyle a kit component without a fight, and also what breaks one: an unlayered element rule in the app's base stylesheet, such as `button { color: inherit }`, `a { color: … }` or `:focus-visible { … }`, beats the kit's components too, so a primary button's words take the page's color and its focus ring the page's.

So name the layers' order in a stylesheet of its own, imported before the kit's, and put the app's element rules in `base`:

```css
/* src/styles/layers.css, imported first */
@layer base, kit;
```

```css
/* the app's base stylesheet */
@layer base {
  a { color: var(--link); }
  button { font: inherit; color: inherit; }
}
```

An app on Tailwind 4 names its layers around Tailwind's: `@layer theme, base, kit, components, utilities;`. The app's class rules stay unlayered, over the kit's.

In `base`, an element rule meant for the app's own buttons and headings leaves the kit's as they are: a checkbox's box, a radio's ring and a switch's track keep their size under `button { min-height: 44px }`, an icon in any of the kit's parts keeps no margin under `button svg { margin-right: … }`, and a heading in the Markdown editor's text keeps its case and color under an app's rules for `h1` to `h6`. KitPageHeader's title is the page's own `h1`, and takes them.

### Your colors

The kit draws no color of its own. Every color a component draws is a `--kit-*` color token the app sets, in a stylesheet of its own:

```css
/* src/styles/kit-theme.css */
:root {
  --kit-surface: var(--page); /* the page's background, which the components sit on */
  --kit-surface-raised: var(--panel); /* panels, dialogs, toasts and open lists */
  --kit-surface-sunken: var(--well); /* a switch's track, a number box's step buttons, a combobox's chips */
  --kit-text: var(--ink);
  --kit-text-muted: var(--ink-soft);
  --kit-accent: var(--brand); /* a primary button's fill, a quiet button's words, a switch that is on, the chosen segment */
  --kit-on-accent: var(--on-brand); /* words on the accent */
  --kit-focus-ring: var(--brand);
  --kit-danger: var(--danger); /* a field's error, an error alert's tone, a danger menu item */
  --kit-danger-fill: var(--danger-fill); /* a danger button's fill */
  --kit-danger-fill-hover: var(--danger-fill-hover); /* a danger button's fill on hover */
  --kit-on-danger: var(--on-danger); /* words on a danger button */
  --kit-success: var(--success);
  --kit-success-fill: var(--confirm); /* a success button's fill */
  --kit-success-fill-hover: var(--confirm-hover);
  --kit-on-success: var(--on-confirm); /* words on a success button */
  --kit-warning: var(--warning);
  --kit-warning-fill: var(--caution); /* a warning button's fill */
  --kit-warning-fill-hover: var(--caution-hover);
  --kit-on-warning: var(--on-caution); /* words on a warning button */
  --kit-info: var(--brand); /* an informing alert's and toast's tone */
  --kit-control-border: var(--edge); /* a control's edge */
  --kit-field-fill: var(--input); /* a text box's, a select's, a date's own fill */
  --kit-highlight: var(--brand); /* what sets a part apart: a panel's title, a fold's heading, a sort arrow, a progress bar, the rule under a bar */
  --kit-hairline: var(--rule); /* a divider */
}
```

A danger, success or warning button fills with colors of its own, apart from its tone's words, so a danger button can stay a deep red under light words in a dark scheme, where words in danger on a dark surface must be light, and a warning button can be an amber under dark words. Each hover is the app's to choose too, since no one direction away from a fill suits both a light and a dark one. To keep a danger button as it was before 0.27.0, fill it with the danger color and mix its hover as the kit did: `--kit-danger-fill: var(--kit-danger);` and `--kit-danger-fill-hover: color-mix(in srgb, var(--kit-danger) 85%, var(--kit-text));`. A field fills with `--kit-field-fill`, which was the raised surface before 0.27.0: an app that sets it to that looks as it did. `--kit-highlight` writes a panel's title, a fold's heading and a table's sort arrow, which took the text color before 0.27.0, and draws a progress bar, which took the accent; set to the text color, it keeps the titles and headings as they were.

A token left unset draws nothing: no fill, border or focus ring, and words in the color around them. `COLOR_TOKENS` in `@jwill89/shared-components-vue/contrast` names every one, so a test can check the app sets them all. The scrim behind a dialog and the shadow under what floats are neutral black, which the kit sets and an app may change (`--kit-scrim`, `--kit-shadow-overlay`). The rest of the tokens, the fonts, sizes, spaces and timings, are in [src/tokens/tokens.css](https://github.com/jwill89/shared-components-vue/blob/main/src/tokens/tokens.css), each with a value an app may change the same way. `KIT_TOKENS` names every token the kit has, the colors among them, so a test can check the app's theme sets no `--kit-` name the kit never reads, as a misspelled one is.

A color that changes with the scheme is written `light-dark(light, dark)`, and follows the `color-scheme` the app declares on its page. Declare it in CSS (`:root { color-scheme: light dark; }`, and the scheme a user picks on the `html` element's class or attribute): an app's production build rewrites `light-dark()` into a form that works only beside a `color-scheme` written in CSS.

### Measuring your colors

The kit names every pair of colors that meet in its components, and the floor each holds to: 7:1 for words, the AAA level, and 3:1 for a control's border or an icon. The contrast is the app's, in its own colors: `@jwill89/shared-components-vue/contrast` lists every pair, the washes and hovers the components mix among them, and `pairRatio()` measures one in the colors the app gives, each token's by its name without `--kit-`, as `[red, green, blue]`. A test that runs them all fails the day a color, or a wash the kit changes, falls below its floor:

```ts
import { COLOR_TOKENS, KIT_TOKENS, TOKEN_PAIRS, describePair, pairRatio, parseHex } from '@jwill89/shared-components-vue/contrast'

it('sets every color the kit draws with', () => {
  expect(COLOR_TOKENS.filter((token) => ourColor(token, 'light') === undefined)).toEqual([])
})

it('sets no token the kit never reads', () => {
  expect(ourTokens.filter((token) => !KIT_TOKENS.includes(token))).toEqual([])
})

describe.each(['light', 'dark'] as const)('in the %s scheme', (scheme) => {
  it.each(TOKEN_PAIRS.map((pair) => [describePair(pair), pair] as const))('%s holds its floor', (_, pair) => {
    expect(pairRatio(pair, (token) => parseHex(ourColor(token, scheme)))).toBeGreaterThanOrEqual(pair.floor)
  })
})
```

`ourColor` and `ourTokens` are the app's own: the hex color it sets a token to in a scheme, and the name of each token its theme sets, without `--kit-`. The entry imports nothing, so it runs under Node with no page.

### Fields

Every control sits in a `KitFormField`, whose slot hands it the id its label names, the ids of the error and hint that describe it, and whether it is in error. Bind them all with `v-bind`:

```vue
<KitFormField v-slot="field" label="Email" hint="The reset link goes here." :error="errors.email" required>
  <KitTextField v-model="email" v-bind="field" type="email" autocomplete="email" />
</KitFormField>
```

A control that stands outside a field, such as a switch in a table's row, takes an `aria-label`, which lands on the control itself and not the row around it, or `labelledBy`, the ids of what names it already (a heading, the row's own cell). Its `class` and `style` stay on the row, to place the whole.

`KitTagInput` holds a list of short words, such as tags: Enter or a comma adds what was typed, each tag shows as a chip with its own Remove button, and `suggestions` show under them as buttons that add one with a press. `normalize` turns what was typed into the tag as the app keeps it, `suggest-after` holds the suggestions back until that many characters are typed, for a long list in no order of likelihood, and `want-suggestions` tells the app the box has focus, the time to fetch them:

```vue
<KitFormField v-slot="field" label="Tags" hint="Up to ten.">
  <KitTagInput v-model="tags" v-bind="field" :max="10" :normalize="(typed) => typed.trim().toLowerCase()" :suggestions="myTags" @want-suggestions="loadTags" />
</KitFormField>
```

`KitDatePicker` takes a date typed in its parts or picked from a calendar. Its model is the date as `YYYY-MM-DD`, or `''` for none, and `min` and `max` take the same, so one picker can bound another, as a loan's due date is held after the day it was lent. Its parts are one group, so it sits in a `group` field, whose caption names it as a label can't:

```vue
<KitFormField v-slot="field" label="Due by" group>
  <KitDatePicker v-model="dueBy" v-bind="field" :min="lentOn" />
</KitFormField>
```

Given `time`, it takes a time of day as well, and its model is a moment: RFC 3339 written in UTC (`2026-06-13T20:00:00Z`), which the server compares as it is. It is shown and typed in `time-zone`, the browser's own by default or a venue's, whose short name follows the parts, and `min` and `max` are moments then too. `KitTimeField` is a time of day on its own, as `HH:mm`, or `HH:mm:ss` with `seconds`; `hour-cycle` sets either to 12 or 24 hours where the locale's way won't do. `KitDateRangePicker` takes a run of days, its two ends bound to the two fields a page keeps, each end's parts a group of its own, named `start-label` and `end-label`; its calendar takes a first press and a second. A screen reader hears either picker's calendar as "Calendar" and the month it shows, or as `calendar-label` where one is given. A start and an end with their times are two `KitDatePicker`s with `time`, the end's `min` the start, as two moments don't sit in one box tidily:

```vue
<KitFormField v-slot="field" label="Report on" group>
  <KitDateRangePicker v-model:start="range.from" v-model:end="range.to" v-bind="field" />
</KitFormField>
<KitFormField v-slot="field" label="Entries open" group>
  <KitDatePicker v-model="form.opensAt" v-bind="field" time />
</KitFormField>
<KitFormField v-slot="field" label="Entries close" group>
  <KitDatePicker v-model="form.closesAt" v-bind="field" time :min="form.opensAt" />
</KitFormField>
```

`KitColorField` takes a color as `#rrggbb`, or `''` for none. Its button shows the color's swatch and hex, and opens a picker with an area for saturation and brightness, a hue slider, the `presets` offered (`DISCORD_COLORS` is Discord's own) and the hex to type; while there is a color, a button beside it clears it. The color is the app's data, a role's or an embed's, never one of the kit's:

```vue
<KitFormField v-slot="field" label="Role color">
  <KitColorField v-model="color" v-bind="field" :presets="DISCORD_COLORS" presets-label="Discord’s colors" />
</KitFormField>
```

A control's `v-model` is typed as what it hands back, so a model typed as a page's own few values takes a list of options named with them, `KitSelectOption<'day' | 'week'>[]`. `KitCombobox` and `KitSegmentedControl` hand back a list given `multiple`, and `KitCombobox` null once cleared, given `clearable`. An empty `KitNumberField` is undefined, so its model is a `number | undefined`.

`KitSelect` takes an option whose value is an empty string, for a choice of none such as "Any size": the closed select shows its words, and choosing it hands the empty string back. It puts options with a `group` under that heading, and takes an `aria-label` where no field's label names it. `KitCombobox` given `search` leaves the searching to the page: it emits `search` with what was typed, shows the `options` the page hands back, says `loading-text` while `loading`, and keeps each choice's words after the results move on; with `multiple`, `max` is the most that may be chosen, counted under the box. `KitSegmentedControl` given `multiple` takes several at once, its model their list, and `KitColorField` given `alpha` takes a see-through color as `#rrggbbaa`, with an opacity slider:

```vue
<KitFormField v-slot="field" label="Books">
  <KitCombobox v-model="books" v-bind="field" :options="found" multiple search :loading="searching" :max="5" @search="lookUp" />
</KitFormField>
```

`KitTermSearch` is a search made of terms chosen as someone types, such as an app bar's search that collects tags. Each term chosen is a chip inside the box, with its own Remove button, and the typing follows the last one. It has no list button: the list opens once something is typed, and the page does the searching, as KitCombobox's `search` does, from the `search` event, handing back `options` and saying `loading-text` while `loading`. Enter picks the first option of each answer and empties the box for the next term. Enter in an empty box emits `submit`, as the Search button joined to the box's end does, once a term is chosen, and Backspace there removes the last chip. The model is the list of the options' values, which the page reads as it likes (a leading "-" as a term left out), and a value no answer has held, one restored from the address say, shows as itself. The `chip` slot draws a chip's face, `chip-class` gives a chip a class of the page's own, and the page's own buttons go in `actions`, after Search, on the same row, which wraps on a narrow screen. Given `no-submit`, the box stands alone, with no Search button and nothing run by Enter in an empty box, for a picker whose page acts on each change to the model, such as a tag blocked as it is picked and unblocked as its chip is removed. It sits in a KitFormField, or takes `label` where no field names it:

```vue
<KitTermSearch v-model="terms" label="Search the gallery" :options="found" :loading="searching" @search="lookUp" @submit="runSearch">
  <template #search-icon><font-awesome-icon icon="fa-solid fa-magnifying-glass" /></template>
  <template #actions><KitButton @click="terms = []">Clear</KitButton></template>
</KitTermSearch>
```

### Turnstile

`KitTurnstileWidget` is Cloudflare Turnstile's check that whoever fills in a form isn't a bot. Its model is the token, `''` until the check passes and again once it expires; a token passes the server once, so the form calls the widget's `reset()` after every try. Cloudflare's script loads the first time a widget needs it, once for every widget on the page.

```vue
<KitTurnstileWidget ref="check" v-model="token" :site-key="siteKey" action="login" />
```

The page's Content-Security-Policy admits the script and its frame: `script-src` and `frame-src` name `https://challenges.cloudflare.com`, and the script carries the page's nonce, which the widget reads from the `<meta property="csp-nonce">` Vite writes when `html.cspNonce` is set, or takes from its `nonce` prop. `theme` draws it `light` or `dark` to match the page; `auto` follows the device. Where the script can't load, the widget says so in an alert, and the next widget tries again.

### Dialogs and confirm

A form in a dialog takes a submit label, and the page closes the dialog once its save has worked:

```vue
<KitDialog v-model:open="adding" title="Add a book" submit-label="Add the book" :busy="saving" @submit="addBook">
  <template #trigger><KitButton variant="primary">Add a book</KitButton></template>
  <KitFormField v-slot="field" label="Title" :error="titleError" required>
    <KitTextField v-model="title" v-bind="field" />
  </KitFormField>
</KitDialog>
```

The form's other buttons go in `footer-start`, at the footer's other end from Cancel and submit, and an icon on the submit button in `submit-icon`. A button that takes the submit button's place goes in `submit`: while what it holds is switched off, the kit's own submit button shows.

```vue
<template #submit>
  <KitButton v-if="conflict" variant="primary" @click="reload">Reload</KitButton>
</template>
```

A box the kit draws around a slot (a footer's start, a panel's actions) is left out when the slot's content is all switched off with `v-if`, so it leaves no gap behind. Cancel is a secondary button in every form dialog, as in the confirm dialog, so the way back looks the same in each.

The question before an irreversible action is `confirm()`. Mount `KitConfirmHost` once, at the app's root, and ask from anywhere:

```ts
import { confirm } from '@jwill89/shared-components-vue'

if (await confirm({ title: 'Delete this shelf?', message: 'Its 12 books go back to unshelved.', confirmLabel: 'Delete the shelf', danger: true })) {
  await deleteShelf()
}
```

`KitDrawer` is a modal the full height of the screen against one side, for what belongs beside the page rather than in its way: a record's history, a list's filters, the navigation on a phone. It holds focus and closes as a dialog does, stands at the end of the line unless `side="start"`, and keeps its title and `footer` in view while its body scrolls. A link in it followed in the same tab closes it, so focus is the page's to place on the next page; with none placed, it goes back to the trigger.

```vue
<KitDrawer title="History">
  <template #trigger><KitButton>History</KitButton></template>
  <AuditList :entries="entries" />
</KitDrawer>
```

A text box takes words or an icon inside its edge, before and after the box (`before`, `after`), which are read with it, a button joined to its end (`button`), and on a password box, a Show password toggle (`revealable`). A box of several lines grows with its text given `grow`, from `rows` lines to `max-rows`:

```vue
<KitFormField v-slot="field" label="Price">
  <KitTextField v-model="price" v-bind="field" inputmode="decimal"><template #after>gil</template></KitTextField>
</KitFormField>
<KitFormField v-slot="field" label="Password">
  <KitTextField v-model="password" v-bind="field" type="password" autocomplete="current-password" revealable />
</KitFormField>
<KitFormField v-slot="field" label="Notes">
  <KitTextarea v-model="notes" v-bind="field" grow :rows="2" :max-rows="10" />
</KitFormField>
```

A lone `KitCheckbox` is a field of its own: its words are its label, and it takes its `hint` and `error` itself. Several boxes that answer one question are a `KitCheckboxGroup`, its value the list ticked, and one answer of several is a `KitRadioGroup`; each sits in a `group` field, takes `options` with a `hint` under any of them, and gathers options with a `group` under that heading. `KitSlider` sits in a `group` field too, and says its value in words with `value-text`; it changes as it moves and fires `commit` once a move is done:

```vue
<KitCheckbox v-model="reminders" hint="A day before, and on the day.">Email me when a loan is due back</KitCheckbox>
<KitFormField v-slot="field" label="Condition" group>
  <KitRadioGroup v-model="condition" v-bind="field" :options="[{ value: 'new', label: 'As new', hint: 'No marks.' }, { value: 'worn', label: 'Worn' }]" />
</KitFormField>
<KitFormField v-slot="field" label="Opacity" group>
  <KitSlider v-model="opacity" v-bind="field" :min="0" :max="1" :step="0.05" :value-text="(v) => `${Math.round(v * 100)}%`" @commit="save" />
</KitFormField>
```

A rating in stars is a `KitRating`, in a `group` field: its value is the stars given, 0 for none, up to `max` (5). It is a radio group, "No rating" first (`none-label`) and then a star a step, each pressed over 44 px and named in words for a screen reader (`star-label`, "3 stars"); the stars up to the one chosen are filled in the accent and the rest outlined, and an app's own star goes in the `star` slot, told whether it is `lit`:

```vue
<KitFormField v-slot="field" label="Rating" group>
  <KitRating v-model="rating" v-bind="field" />
</KitFormField>
```

`KitFileField` sends files, in a `group` field: a button opens the device's picker, or with `drop` a wide zone takes dropped files as well. It says under the button what it takes, refuses in words a file of a kind it doesn't take (`accept`, each kind with its name), one over `max-size`, or more than `max-files`, and lists each file with a Remove button that names it, and with `previews`, the picture, read into a `data:` address. The server checks every file again:

```vue
<KitFormField v-slot="field" label="Scans" group>
  <KitFileField v-model="scans" v-bind="field" :accept="[{ type: 'image/png', name: 'PNG' }, { type: 'application/pdf', name: 'PDF' }]" :max-size="25 * 1024 * 1024" multiple :max-files="4" drop />
</KitFormField>
```

Each choice it takes is an `add` event too. An app that sends each file as it is chosen binds no model and keeps its own list, which `held` counts against `max-files`, or passes what it has saved as `saved` (`KitSavedFile`: a name, and a picture's `src` and a `size` where it has them), listed above the files chosen; a saved file's Remove asks the app to take it out (`removeSaved`), and once it is gone the field says so and moves focus on. While the app sends, `busy` shows a spinner on the button and the field takes nothing more. The button's icon comes from the `choose-icon` slot, and `words` changes any of the field's words (`KitFileFieldWords`, over `FILE_FIELD_WORDS`), so a field that takes pictures says so:

```vue
<KitFileField v-bind="field" :accept="pictures" multiple :max-files="8" previews :saved="photos" :busy="uploading" :words="{ chooseMany: 'Choose pictures' }" @add="upload" @remove-saved="removePhoto" />
```

A dialog grows to its `width`: `narrow`, the default, `wide` for a long form, or `widest` for a record shown whole. A `persistent` one closes only by its own buttons, with no Close button, Escape or press outside, as an age check must; and while `busy`, no dialog closes at all. `ask()` puts a question with more than one way to go ahead through the same host as `confirm()`, and resolves to the value of the answer chosen, or `null` for Cancel:

```ts
const choice = await ask({
  title: 'This shelf changed while you were editing',
  message: 'Load theirs to see what changed, or keep yours over it.',
  answers: [{ value: 'theirs', label: 'Load theirs' }, { value: 'mine', label: 'Keep mine', primary: true }],
})
```

### Order, saving and passkeys

`KitReorderList` is a list a person puts in order, its model the rows as they stand. Each row starts with its handle, and moves by the arrow keys on it (Home and End to either end), or by a drag of it, which carries the row with the pointer while the rows it passes move aside to make its room; the focus goes with the row, each move is read out ("Poetry, 1 of 4"), and `move` says which row went where. `row-label` names a row for its buttons and what is read, and the `row` slot draws it:

```vue
<KitReorderList v-model="shelves" label="Shelves, in the order they show" row-key="id" row-label="name" />
```

A switch at the list's top right, "Arrow buttons" (`switch-text`), shows two arrow buttons by each row's handle, one over the other, for whoever would rather press than drag. It starts off; `v-model:arrows` keeps the choice, in the app's own storage if it is to last. A page with several lists gives each `hide-switch` and the same `arrows`, and draws one KitSwitch for them all. The `hint` slot puts words on the switch's line, such as how a row moves.

`layout="grid"` draws the rows as cards side by side, for pictures and other things told apart by sight. The arrow keys then go across and up and down, the arrows point back and on, named "Move Dune earlier" and "later", and a mouse drags a card by what it shows as well as by its handle, while a finger takes the handle, so one on a picture still scrolls the page. A class on the list sets an app's own `grid-template-columns`:

```vue
<KitReorderList v-model="pictures" layout="grid" label="Pictures of Fern" row-key="id" row-label="name">
  <template #row="{ row }"><img :src="row.src" alt="" /></template>
</KitReorderList>
```

`KitSaveBar` is the bar a form saves from, held at the foot of the screen while there is something to say: unsaved changes with Save and Discard, then saving, then saved, or a conflict with Reload, the record having changed elsewhere. The page keeps the `state` and acts on each button. `useLeaveGuard()` asks before unsaved work is left, by the browser's own prompt and, given the router's hook, through `confirm()` for a move within the app; the kit never imports Vue Router, so the app hands it over. Its `mayLeave()` asks the same before a leaving of the page's own, such as closing a drawer:

```ts
import { onBeforeRouteLeave } from 'vue-router'
const { mayLeave } = useLeaveGuard(() => dirty.value, { onBeforeRouteLeave })
```

A save bar never hides the control with focus. While it shows, the box it scrolls in (the page, for a bar on the page) keeps room at its foot for it: its height and twice its lift from the foot, in `--kit-save-bar-room`, which the kit sets as that box's `scroll-padding-bottom`, so a control tabbed into view from off screen lands above the bar. One already on screen under it is scrolled clear as it takes focus by keyboard, as is the field being typed in when the bar shows or grows over it; a control a press focused is left where it is. The room is gone once the bar goes, and the toasts sit above it while both show.

The kit sets only the foot of that box's scroll padding, and only while a bar shows, so an app's `scroll-padding-top` for a sticky header stands. An app that sets its own `scroll-padding-bottom` there, or the `scroll-padding` shorthand, adds the room to its own, outside any layer: an unlayered rule overrides the kit's, and one in `base` gives way to it while a bar shows. `--kit-save-bar-room` is `0px` while no bar shows:

```css
html { scroll-padding: 4rem 0 calc(1rem + var(--kit-save-bar-room)); }
```

`usePasskeys()` signs in with a passkey, or adds one, through two calls to the app's own server: one fetches WebAuthn's options with the server's challenge, the other sends the browser's answer, which the server checks and keeps. Each resolves to what the server answered, or to nothing when the person closed the browser's prompt, which is no failure; anything else throws, and `passkeyFailure()` says whether the browser's side failed. With `autofill`, a sign-in waits for a passkey picked from a username box that takes `autocomplete="username webauthn"`. `KitPasskeyList` lists an account's passkeys, renames each in a dialog and asks before a remove, then tells the page, which makes the call:

```ts
const passkeys = usePasskeys()
const session = await passkeys.signIn({ options: api.passkeyOptions, verify: api.passkeySignIn })
```

```vue
<KitPasskeyList :passkeys="keys" :adding="adding" @add="addKey" @rename="renameKey" @remove="removeKey" />
```

Where the app's server can't rename a passkey, `:renamable="false"` offers no Rename.

### Pages, alerts and states

Every page opens with `KitPageHeader` and puts its content in `KitPagePanel`s. A list says it is loading, empty or failed with `KitLoadingState`, `KitEmptyState` and `KitErrorState`, never one for another, and a condition the person must act on is a `KitAlert` where it applies:

```vue
<KitPageHeader title="Living room" description="Twelve books, two shelves." :crumbs="[{ label: 'Shelves', to: '/shelves' }]">
  <template #actions><KitButton variant="primary" @click="adding = true">Add a book</KitButton></template>
</KitPageHeader>
<KitPagePanel title="Books">
  <KitLoadingState v-if="loading" label="Loading the books…" />
  <KitErrorState v-else-if="failed" title="Couldn’t load the books" :message="failed.detail" @retry="load" />
  <KitEmptyState v-else-if="books.length === 0" title="No books on this shelf" />
  <BookList v-else :books="books" />
</KitPagePanel>
```

The header and a panel take a KitHelpTip beside the title in their `help` slot, an icon before it in their `icon` slot, and a short line over it in `eyebrow`; the header also takes `back`, a link to the page someone came from, and an icon before each crumb's words from its `crumb-icon` slot, given the crumb and its place (`index`), the words alone naming the link. A page with no title on show, such as a picture that leads its page under an h1 hidden from sight, draws the same trail alone with `KitBreadcrumbs`, which takes the same `crumbs` and `crumb-icon` slot and is named "Breadcrumb" unless its `label` says otherwise: `<KitBreadcrumbs :crumbs="openedFrom" />`. Either trail ends at its last crumb, with no separator after it. A panel that holds a group of a form's fields is a `fieldset`: a group named by its heading, which a screen reader says as it goes into any field in it, and described by its line:

`layout="bar"` draws the header as a bar across the page, as an app's top bar is: the title centered, the `start` slot at its start for a button such as Back or a menu's toggle, the `actions` at its end, and a rule in `--kit-highlight` under it, the description centered under the rule. Where the bar is narrower than 40rem, what stands at either end shares a row over the title. The title is the page's `h1` in either layout.

```vue
<KitPageHeader title="Raffles" layout="bar">
  <template #start><KitButton :to="{ name: 'admin' }">Back</KitButton></template>
  <template #actions><KitButton variant="success" @click="draw">Draw a winner</KitButton></template>
</KitPageHeader>
```

```vue
<KitPagePanel title="This edition" fieldset>
  <KitFormField v-slot="field" label="ISBN"><KitTextField v-model="isbn" v-bind="field" /></KitFormField>
</KitPagePanel>
```

A KitHelpTip's note may be a short list of terms, as a `<dl>`.

A list of things that each open a page of their own is a list of `KitLinkCard`s. Each is one link, named by its title and pressed anywhere on the card, so it holds no buttons of its own; a card that needs them is a `KitPagePanel`. `to` leads through RouterLink and `href` anywhere, `level` sets its heading's level, and the `media`, `icon`, `badge` and `footer` slots draw a picture across its top, an icon over its title, a badge after it and words at its foot:

```vue
<ul class="raffles">
  <li v-for="raffle in raffles" :key="raffle.id">
    <KitLinkCard :title="raffle.title" :to="{ name: 'raffle', params: { id: raffle.id } }">
      <template #media><img :src="raffle.prize" alt="" /></template>
      <p>{{ raffle.cost }}</p>
    </KitLinkCard>
  </li>
</ul>
```

### Badges, details and parts that open

`KitBadge` marks a thing's state or kind in words, in a `tone` an alert takes or none, with the app's icon in its `icon` slot. `KitDescriptionList` lays a record's details out as terms beside what they name, one `KitDescriptionItem` each, and stacks each term over its value where the list is narrow. `KitDisclosure` opens a part under a button, in a heading where given `heading-level`, and `KitAccordion` sets several parts one under another, `multiple` open at once with Open all and Close all where asked (`toggle-all`). A closed part stays in the page, so the browser's find in page reaches into it. `KitProgress` shows how far a long job has got, in words with `value-text`, or a bar that moves while `value` is null:

```vue
<KitBadge tone="error">Overdue</KitBadge>
<KitDescriptionList>
  <KitDescriptionItem term="Author">Ursula K. Le Guin</KitDescriptionItem>
  <KitDescriptionItem v-if="book.callNumber" term="Call number">{{ book.callNumber }}</KitDescriptionItem>
</KitDescriptionList>
<KitDisclosure summary="Older releases" :heading-level="3">…</KitDisclosure>
<KitAccordion v-model="open" :items="releases" multiple toggle-all>
  <template #default="{ item }">…what {{ item.title }} holds…</template>
</KitAccordion>
<KitProgress label="Looking up covers" :value="done" :max="total" :value-text="(v, max) => `${v} of ${max} covers`" />
```

### Toggles, copying and the skip link

A button given `pressed` is a toggle: it says whether it is on (`aria-pressed`) and fills with the accent while it is. Its words stay the same either way, naming what it turns on, and its icon slot is told `pressed`, so the app's icon may change with it. `KitCopyButton` copies its `text` and says how it went, in its words and to a screen reader, never that it worked when the browser refused; `copyText()` does the same copy from code and answers whether it worked. `KitSkipLink` goes first in the app's shell, and takes focus to `<main id="main-content">` without putting a hash in the address:

```vue
<KitIconButton label="Favorite" :pressed="favorite" @click="favorite = !favorite">
  <template #default="{ pressed }"><font-awesome-icon :icon="pressed ? 'fa-solid fa-heart' : 'fa-regular fa-heart'" /></template>
</KitIconButton>
<KitCopyButton :text="link">Copy the link</KitCopyButton>
```

A button given `size` is drawn `small`, for a dense table's rows, or `large`, for a screen used standing up; a small one is still pressed over 44 px, its fill drawn smaller inside that. Given `to`, a button leads to a page of the app's own, through RouterLink where the app has Vue Router.

### Toasts

Mount `KitToastHost` once, at the app's root, beside `KitConfirmHost`, and raise a toast after an action from anywhere, the app's global error handler included:

```ts
import { useToast } from '@jwill89/shared-components-vue'

const toast = useToast()
toast.success('Saved the shelf')
toast.error('That didn’t save', problem.detail)
```

`useToast()` raises a toast in one of four tones, `success`, `error`, `warning` and `info`, each with a title and an optional detail, and gives back its id, which `dismiss()` takes to close it early. `onToast()` hears each toast as it is raised and gives back the call that stops it, for an app's own log or its tests, and `dismissAllToasts()` closes every one, as tests do between cases.

A toast reports how a finished action went and goes; a condition the person must act on is a KitAlert on the page, which stays. Reka reads each toast to a screen reader from a live region of its own beside the toasts, an alert: an error or a warning at once, the rest when it next pauses, and a toast raised in an open dialog too. A test that finds an alert by its role alone finds that one while a toast shows. An app with a fixed bar along the top maps `--kit-toast-inset-top` to the bar's height.

The toasts never hide the control with focus. They keep to the top of the screen, but while a control focused by keyboard lies under one they move to the foot, above a save bar on the page, and back to the top once a control lies under one there, or the last toast goes. A control too tall to clear at either edge, such as a table's frame that scrolls, keeps them at the edge where they hide less of it. They move at once, with nothing to animate, and take `kit-toast-stack--bottom` while at the foot.

A toast may carry an action, such as Undo, and stays until it is used or dismissed; `duration` keeps any toast for as long as given, and `setToastDurations()` sets how long each tone's stay across the app:

```ts
toast.success('Removed “Emma”', undefined, { action: { label: 'Undo', onClick: restore } })
setToastDurations({ success: 3000, error: 6000 })
```

### Tabs, menus and pages

`KitTabs` splits one page into parts, a row of tabs over the chosen one's part, each part the slot named by its tab's key. The arrow keys move along the row and Enter chooses. The page holds the chosen key, so it can keep it in the address. A row of links to other pages is navigation, not tabs.

```vue
<KitTabs v-model="part" label="Shelf" :tabs="[{ key: 'books', label: 'Books' }, { key: 'loans', label: 'Loans' }]">
  <template #books><BookList /></template>
  <template #loans><LoanList /></template>
</KitTabs>
```

`KitMenu` holds the actions a row has no room for, behind one button named by `label`: `KitMenuItem`s, with `KitMenuLabel`, `KitMenuSeparator`, and a `KitMenuRadioGroup` of `KitMenuRadioItem`s for a choice of one, such as a theme. An item that can't be undone is `danger`. While open it leaves the page as it is, as a menu isn't a dialog; `modal` hides the page from screen readers and holds focus in the menu instead, as an open select does. A row's own actions stay buttons at its end, never in a menu.

```vue
<KitMenu label="Account">
  <KitMenuItem @select="openSettings">Settings</KitMenuItem>
  <KitMenuItem danger @select="signOut">Sign out</KitMenuItem>
</KitMenu>
```

`KitPagination` is the pages of a long list: Previous, the page numbers around the one shown, and Next, with a box that goes straight to a page past `jumpFrom` pages. Its model is the page, from 1, which the page keeps in the address with the list's search and order; with one page it shows nothing. On a phone's width it keeps to one line, Previous and Next as their icons and where the list stands (`position-text`, "Page 3 of 20") in place of the numbers.

```vue
<KitPagination v-model:page="page" :page-count="pageCount" label="Pages of books" />
```

A tab's `count` shows after its words. A `KitMenuItem` given `to` or `href` is a link, which opens in a new tab as a link does. `KitNavList` is a list of links to one part of an app's pages, the page on screen marked, its groups folding under their headings with `foldable`, folding away behind a button on a phone, or laid in a row with `horizontal`:

```vue
<KitNavList label="Settings" :items="[{ label: 'Profile', to: '/settings/profile', group: 'You' }, { label: 'Members', to: '/settings/members', group: 'Server' }]" foldable remember="settings" />
```

With Vue Router it finds the page on screen itself: the link leading to it, or else the deepest link holding it, as Tickets holds a ticket's page, marked `aria-current="true"`; an item with `exact` (an overview) is marked on its own page alone. Without the router, an item's `current` marks it. The group holding the page on screen opens on each move into it, and the rest stay as the person left them, kept in the browser under `remember`; a folded heading holding the page on screen is marked, and described as holding it. On a phone the button names the page on screen, and the list folds away once another page is chosen. It folds behind that button below `fold-below` of the window's width, `40rem` by default, so an app folds it where its own layout changes, and its chevrons come from the `chevron` slot. A link with no `group` keeps its own place among the groups.

### Tables

`KitDataTable` is the one table a list of records sits in. Give it the whole list: it searches, sorts and pages it itself, so a sort orders every row, not the page on screen. Search, sort and page are models the page keeps in its address, as the standards ask, and a new search or sort starts at page one. A sortable column's heading is a button and says which way it sorts. A cell is the row's field, its column's `text`, or the `cell-<key>` slot's; loading, failed, empty and nothing matching each show in the rows' place; `selectable` adds a box to each row and one that selects every matching row on every page. Wider than its panel, it scrolls inside its frame.

```vue
<KitDataTable
  v-model:search="query.search" v-model:sort="query.sort" v-model:page="query.page"
  :rows="books" :columns="columns" row-key="id" label="Books" :page-size="25" searchable
  :loading="loading" :error="problem?.detail" @retry="load"
>
  <template #cell-actions="{ row }"><KitButton @click="open(row)">Open <span class="visually-hidden">{{ row.title }}</span></KitButton></template>
</KitDataTable>
```

Each column is a `KitColumn`: its `key` and `label`, whether it is `sortable`, a `sortValue` where it sorts by something other than what it shows, a `text` where it shows something other than the field, `hideLabel` for a heading only screen readers need, such as a column of buttons, and `rowHeader` for the column that names each row, whose cells a screen reader reads with the others. A list read again while it has rows keeps them, marked busy; the empty and nothing-matching states take a title and a line under it (`emptyTitle` and `emptyMessage`, `noMatchTitle` and `noMatchMessage`), and the states' icons come from the `empty-icon`, `no-match-icon` and `error-icon` slots. For a list too large to send whole, give the table one page and the count of every row as `total`: it then leaves searching, sorting and paging to the server and its models say what to fetch. The standards give a table the whole list, so a list paged this way is a departure the app records.

The rest is asked for, and a table that asks for none of it is drawn as before:

- **Rows that open**: a `detail` slot shows more under a row, opened by a button of its own in the row's first cell, named "Details" and the row's name (`detailLabel`), its chevron from the `expand-icon` slot. The rows open are `v-model:expanded`, by their keys.
- **Filters**: a column marked `filter` offers its values over the table, each with how many rows hold it among those the search and the other filters leave, as `v-model:filters`, and a new choice starts at page one. A column whose rows hold several values gives them as `values`. Given the whole list, a choice no row holds any more lets go. With a server's page, the server's counts come as `facets`, and the filters go to the server with the search.
- **Groups**: `groupBy` names the field rows are kept together by, each group under a heading row, which the `group` slot draws, and sorted within it. Rows with nothing in the field come last, under `noGroupText`.
- **A CSV**: `csv`, the file's name, adds a button that saves every row matching, in the order shown, each column as its `csv` or its text; `csv: false` leaves a column out, as one with `hideLabel` and no `csv` is. Words a spreadsheet would run as a formula are kept as text. With a server's page, the button sends `download`, and the page fetches every row and hands them to the table's `exportCsv(rows)`. `toCsv()` and `downloadCsv()` make and save one elsewhere.
- **Column widths**: `resizable` gives each heading an edge to drag, which the arrow keys also move (Shift by more, Home puts it back), and a "Column widths" panel that does the same by buttons. The widths are `v-model:widths`, in pixels, for a page to keep.
- **Cards**: `stackBelow`, a length in `px`, `rem` or `em`, shows each row as a card, every cell under its heading's name, where the table is narrower than that.
- **Columns a phone leaves out**: a column's `hideBelow`, a length as `stackBelow`'s, isn't drawn where the table is narrower than that, for a lesser column a phone has no room for. The search, the filters, the sort and a CSV still read it.

```vue
<KitDataTable
  v-model:search="query.search" v-model:sort="query.sort" v-model:page="query.page"
  v-model:filters="query.filters" v-model:expanded="open" v-model:widths="widths"
  :rows="loans" :columns="columns" row-key="id" label="Lending" group-by="room"
  csv="lending" searchable resizable stack-below="40rem"
>
  <template #detail="{ row }"><p>{{ row.note }}</p></template>
</KitDataTable>
```

`page-sizes` offers a choice of rows on a page beside the pages, which `v-model:page-size` keeps; `pages-above` shows the pages over the rows as well, and a page turned from those under the rows then brings those over them into view, the focus on the same control there, so the new page reads from its first row; and the `toolbar` slot puts the page's own buttons with the table's.

### Tooltips, covers and pictures

`KitTooltip` puts a short note on the one control in its slot, shown on hover and on focus and gone on Escape. It adds to the control's name and never stands in for it, so an icon-only control still takes its own `label`. Every tooltip needs Reka's `TooltipProvider`, mounted once at the app's root around everything else; without it, a tooltip breaks the whole part of the page it sits in. The app takes it from `reka-ui` at the version the kit pins, since a provider from another version is one the kit's tooltips can't find.

```vue
<KitTooltip text="Copies the link to this shelf">
  <KitButton @click="copyLink">Copy the link</KitButton>
</KitTooltip>
```

`KitPopover` opens a small panel from the control in its `trigger` slot, for a note or a few controls of that control's own. It opens on a press, so it works on a phone where a tooltip can't, may hold links and buttons, and is named by its control's words. It may hold a field, drawn at the size of every other field, whatever its control sits in. Where its trigger is a form field's control, such as a color swatch, give it the field's `id`, so the field's label names it. `KitHelpTip` is the help affordance built on it: a question mark beside a title, named "About" and its `topic`, opening a short note.

```vue
<h2>Waitlist <KitHelpTip topic="the waitlist"><p>People who asked for a copy, in order.</p></KitHelpTip></h2>
```

`KitLoadingOverlay` covers what it wraps while something must finish before it is used again, a save say: the content can't be reached or pressed, is marked busy, and lies under a panel that says what is under way. Focus that was inside waits on the panel and goes back afterwards. Wrap a page's content in it to cover the page.

```vue
<KitLoadingOverlay :active="saving" label="Saving your reading…">
  <ReadingForm @save="save" />
</KitLoadingOverlay>
```

`KitLightbox` shows images one at a time, as large as the screen allows, named by each image's own `alt`. Open it with `v-model:open` at the image `v-model:index` names; the arrow keys and its buttons move through several, "Full size" shows one at its own size, and a bar holds the caption, the place among the rest and a link to the original (`href`). An image's `sources` add the forms a `<picture>` offers, such as AVIF.

```vue
<KitLightbox v-model:open="viewing" v-model:index="at" :images="photos" />
```

In `KitLightbox` a swipe moves between images on a touch screen, an image at full size pans by dragging as well as by scrolling, and the `actions` slot puts the app's own buttons in its bar, given the image on screen. `openLightbox(images, start)` opens the app's one viewer from anywhere, which a `KitLightboxHost` at the app's root draws.

A pinch zooms the image itself, up to four times its fitted size, about the point between the fingers, rather than the whole page: one finger pans a zoomed image, and it swipes to no other until it is back at its fitted size. A double tap or a double click on the image zooms in there and back out, a trackpad's pinch (a wheel turned with Ctrl held) zooms as a pinch does, and every image starts at its fitted size. "Full size" stays the way by a button and the keys. An image may be drawn upside down (`turned`), as a reversed card is, with the app's own button in the `actions` slot passing it again upright; and it may name a `fallback`, shown in its place when its own file fails to load, such as the original while a smaller copy is still being made.

```vue
<!-- cards: each reversed card with `turned: !upright` -->
<KitLightbox v-model:open="viewing" v-model:index="at" :images="cards">
  <template #actions>
    <KitButton :pressed="upright" @click="upright = !upright">Show upright</KitButton>
  </template>
</KitLightbox>
```

### Markdown and Discord

`KitMarkdownEditor` is the one Markdown editor: formatted text on screen, Markdown in its model. It is the package's `/editor` entry, apart from the rest, so load it on first use and a page with no editor never carries TipTap:

```ts
const KitMarkdownEditor = defineAsyncComponent(() =>
  import('@jwill89/shared-components-vue/editor').then((m) => m.KitMarkdownEditor),
)
```

```vue
<KitFormField v-slot="field" label="About the shelf" group>
  <KitMarkdownEditor v-model="about" v-bind="field" :limit="5000" />
</KitFormField>
```

It sits in a `group` field, whose caption names it, since a label's `for` reaches only a form control. A toolbar of what it can write sits above the text, and Markdown typed straight in (a line started with `#`, `>` or `-` and a space, `**bold**`, `[words](https://…)`) takes its form as it is typed, except in code; pasted text is read as Markdown, and copied text is written as Markdown. Its `limit` counts the Markdown it writes, which is what a server counts. A tool's icon comes through its `tool-<name>` slot (`tool-bold`, `tool-heading-2`, `tool-link`); a tool with none draws a sign of its own. The Time popover's date picker and select take the app's icons through the slots they take themselves: `open-icon`, `previous-icon`, `next-icon`, `chevron` and `check`. Every word it writes is the app's to change: `words` takes any of them (`KitMarkdownEditorWords`), its tools' names, its popovers, its count and what a screen reader hears, and the rest stay as `MARKDOWN_EDITOR_WORDS` holds them.

`dialect` says which Markdown it writes. `commonmark`, the default, is for an app's own pages; its toolbar offers headings 2 and 3 unless `headings` says otherwise. `discord` writes Discord's own: `__` is underline, with a button of its own, and bold is always `**`; spoilers, subtext and a quote to the end of the message; every line is its own. Discord's mentions, channels, roles, emoji, times and commands show by the `names` the app gives, and as `@`, `#`, `:` or `/` is typed the editor asks `suggest(kind, query)` for what matches, so a server's members are searched rather than listed whole; the one chosen goes in as its token, as does a token typed out whole (`<@id>`). `addresses` names the words an app puts an address in the place of as it posts (`:addresses="['$URL']"`): each is a link wherever an address would be, as in `[Watch]($URL)`, and the Link tool takes one in either dialect. The previews read the text they are given, so an app fills those words first. The Time tool puts in a time from a date with its time, typed in the person's own zone, and how Discord should show it. `profile` narrows a dialect for one field: `inline` takes marks only, on one line, for an embed's title or a field's name, and `plain` takes no Markdown at all, for a footer.

```vue
<KitFormField v-slot="field" label="Announcement" group>
  <KitMarkdownEditor
    v-model="message" v-bind="field" dialect="discord" :limit="2000"
    :names="{ members, roles, channels, emoji }" :suggest="searchServer"
  />
</KitFormField>
```

An app's own pieces go in `extensions`, each a TipTap extension with its Markdown, and its toolbar tools where it has any (`tool`, `tools`); in the CommonMark dialect the editor reads and writes each by its own Markdown. One of the app's that takes a kit piece's name, `paragraph` say, takes its place. An extension's tools stand as a group of their own: one with `applies` shows only while the text at the cursor takes it, as a table's row tools inside a table, and one with a `menu` opens a list of items to choose from, the focus going back to the text once one runs:

```ts
const widgets: KitEditorExtension = {
  extension: Widget,
  tools: [
    { name: 'add-row', label: 'Add a row', glyph: '+', applies: (e) => e.isActive('table'), run: (e) => e.chain().focus().addRowAfter().run() },
    { name: 'widget', label: 'Insert a widget', glyph: '▦', menu: () => names.map((name) => ({ label: name, run: (e) => e.chain().focus().insertWidget(name).run() })) },
  ],
}
```

In the `full` profile, the toolbar's last tool, in its far corner, shows the text as its Markdown in place, to read or edit as it is stored, and then shows it formatted again. While the Markdown shows, it is a plain text box that takes the field's `id`, name and description, and the formatting tools are off. What is typed there is the value, exactly as typed; once the formatted text shows again, it reads that value through the dialect's own reading, as it reads a value the app sets. A switch by itself never changes the value: only an edit does. A press from the text moves the focus on to the text that then shows, and a key leaves it on the toggle. `view` says which shows, `formatted` or `markdown`, so a page can start an editor on its Markdown or keep which one shows with `v-model:view`. `:view-toggle="false"` takes the tool away, and `view` still works for a control of the app's own. The tool's icon comes through `tool-markdown`, and its words are `markdown` and `markdownText`.

```vue
<KitMarkdownEditor v-model="about" v-model:view="aboutView" v-bind="field" />
```

`KitDiscordPreview` draws Discord's Markdown as Discord does, by the same `names`, read by the same grammar as the editor's Discord dialect, so the two agree. `inline` reads marks only, on one line, as Discord does in an embed's title.

```vue
<KitDiscordPreview :text="message" :names="{ members, roles, channels }" />
```

`KitDiscordEmbedEditor`, in the `/editor` entry with the Markdown editor, edits one embed in the shape Discord's API takes (`KitDiscordEmbed`), so an app posts what it holds as it is: the title and its link, the words, the author with their link and picture, the color, a large and a small picture, the fields, side by side or not, and the footer with its picture and time. Each part counts against Discord's own limit, and the whole embed against its 6,000 characters. Pictures are URLs, as Discord takes them (`attachment://file.png` for an upload); the app passes the ones to choose from, and the parts that take a picture show with them. `errors` holds what a check of the embed found wrong, by each part's place in Discord's shape (`title`, `author.name`, `fields[0].value`):

```vue
<KitDiscordEmbedEditor
  v-model="message.embeds[0]" label="Embed 1" :pictures="uploads"
  :names="names" :suggest="searchServer" :errors="problems"
/>
```

Every word it writes is the app's to change: `words` takes any of them (`KitDiscordEmbedEditorWords`), and the rest stay its own, as `DISCORD_EMBED_EDITOR_WORDS` holds them; a word with a place or the embed's name in it is a function of it (`fieldName: (place) => …`). The app's icons reach every control inside it through the slots those take: `tool-<name>` for its Markdown editors, `open-icon`, `previous-icon` and `next-icon` for the calendars, `chevron` and `check` for the selects and the color's swatches, `clear` for the color's clear button, and `add-icon` and `remove-icon` for its own buttons. Its Markdown editors take their words from `editorWords`, and `addresses` as KitMarkdownEditor does.

An app that keeps fewer of the embed's parts names those it keeps none of in `omit`, by their places (`url`, `author`, `author.url`, `author.icon_url`, `color`, `image`, `thumbnail`, `fields`, `footer`, `footer.icon_url`, `timestamp`), and they aren't offered.

Given `v-model:components`, the message's rows of buttons in Discord's shape (`KitDiscordActionRow`), it edits the message's link buttons too: each button's words, link and emoji, up to `max-buttons`, five by default, written back five to a row as Discord lays them out.

`KitDiscordMessagePreview` draws the message as Discord will: the bot with Discord's App tag, the text, each embed as `KitDiscordEmbedPreview` draws one (its bar of color, its fields in Discord's rows, its pictures and footer), the pictures under them, and its link buttons (`components`), each opening its link in a new tab. Since a URL such as `attachment://file.png` is no browser's, `picture` turns one into what to draw and what it shows; a web address it doesn't know is drawn as it is. An embed with no color takes `accentColor`, the bot's own in the server.

```vue
<KitDiscordMessagePreview
  sender="Shelf bot" :avatar="botAvatar" :content="message.content" :embeds="message.embeds"
  :names="names" :accent-color="accent" :picture="(url) => uploadsByUrl[url]"
/>
```

### Sizes, counts and days

The kit writes a file's size, a count and a day in the page's language (its `<html lang>`), and exports how, so an app's own pages write them the same way: `formatBytes(3565158)` is "3.4 MB", each unit 1,024 of the one below; `formatCount(12400)` is "12,400"; and `formatDay('2026-12-14')` is "Dec 14, 2026" in every time zone, while a moment such as `formatDay('2026-12-14T03:30:00Z')` is the day it falls on in the browser's zone, "Dec 13, 2026" in Chicago. Text that isn't a date, or a day that isn't on the calendar, is handed back as it was.

### Icons

Kit components take icons through slots, so the app's own icon set draws them and the kit carries no icon library, Font Awesome's or any other. Whatever renders an icon goes in the slot: Font Awesome's `<font-awesome-icon>`, another library's component, or an inline `<svg>`. The kit hides it from screen readers, since the button's words or label already name it.

Every button has an edge or a fill unless it asks for neither: `variant="quiet"` and `variant="plain"` draw words or an icon alone, for a mark inside something with an edge of its own, such as the cross that clears a field. A button that does something in a row or on a page keeps its edge, so it looks like one.

```vue
<KitButton variant="primary" @click="addBook">
  <template #icon><font-awesome-icon icon="fa-solid fa-plus" /></template>
  Add a book
</KitButton>

<KitIconButton label="Delete the shelf" variant="danger" @click="deleteShelf">
  <font-awesome-icon icon="fa-solid fa-trash" />
</KitIconButton>
```

## Developing

Requires **Node 26 or later**, [Task](https://taskfile.dev) and PowerShell 7.6 or later. The repo holds the shared tooling as a git submodule, so clone with `--recurse-submodules`, or run `git submodule update --init` once.

```bash
task setup    # install the dependencies, which also builds the package
task dev      # the playground (http://localhost:5173): every component in each of its states
```

`task` alone lists every command, and `task check` runs everything CI runs. [AGENTS.md](https://github.com/jwill89/shared-components-vue/blob/main/AGENTS.md) is the guide to the code: its conventions, known traps, and the recipes for adding a component and cutting a release.

## License

[MIT](LICENSE)
