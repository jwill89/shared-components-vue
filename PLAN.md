# shared-components-vue: Plan

Written November 5, 2026, and checked again against each app's code on November 18 and December 1. This is the kit's own plan. The standards every project follows live in shared-tooling's `standards/`; this file covers only what is specific to the kit, and links there rather than repeating it.

Work here starts after the apps' shared-tooling rollouts (`plans/shared-tooling-rollout.md`; Senpan's move to huma, the last step before it, finished on November 10, and TarotGen.io's Go port was dropped on November 6). Those are done, and Home Library and Kindred have since moved their sign-in into huma, so building starts on November 18, 2026.

## What it is

- Vue 3 components built on Reka UI's headless primitives, which supply the WAI-ARIA roles, keyboard handling and focus management.
- Styled only through design tokens, written as plain CSS custom properties, so each app keeps its own look.
- Used by every Vue front end except MirageGO, which is left out for now (see Rollout order). Family Card Game is React and stays on Mantine. The résumé site loads Vue from a script tag with no build step, so it stays out too.
- Versioned and released on its own, apart from shared-tooling: an app takes a new kit version on purpose, never because a lint rule changed.

## Why replace what's there

The Vue apps use four approaches today: PrimeVue with Tailwind (Home Library, Kindred), Bulma with Reka UI (the Gallery, TarotGen.io), Reka UI with no styled library (MathBot, and Fantasy Dossier's dialog since November 15), and hand-written components (Senpan, Fingerprint Generator and the rest of Fantasy Dossier).

- **Bulma** is maintained, but barely: still on 1.0.4, with about 400K weekly npm downloads against Tailwind's 125M.
- **PrimeVue** works, but it's styled first, so apps keep overriding its look. Its published roadmap leans toward the paid PrimeVue+ suite and templates, with nothing on accessibility.
- **Each app's own components**, on Reka UI or hand-written, repeat the same work in every app, and each hand-written copy has to get keyboard and focus handling right on its own.

## Decisions

Decided for the kit on November 5, 2026:

- Reka UI underneath, with design tokens as plain CSS custom properties.
- No Bulma, PrimeVue, Tailwind or Font Awesome dependency. Icons come in through slots, so each app keeps its own Font Awesome setup, and the kit's CI never needs the Font Awesome Pro token.
- Vue is a peer dependency. Reka UI is a regular dependency at a pinned version, so apps don't manage it.
- Vapor waits. Reka UI's components are regular (virtual DOM) components, so the kit moves to Vapor only once Reka UI supports it.

Decided on November 18, 2026, after checking the plan against each app's code:

- Component names take the `Kit` prefix: `KitButton`, `KitDialog`, `KitConfirmDialog`. The shared ESLint refuses one-word names and the names of HTML elements (`vue/multi-word-component-names`, `vue/no-reserved-component-names`), so `Button` or `Dialog` can't pass. The prefix matches the `--kit-` tokens and the classes (`.kit-button__icon`), never collides with an app's own `Base*`, `App*` or `PageHeader` while the app moves over screen by screen, and a search for `Kit` shows where an app uses the kit.
- Tokens take the `--kit-` prefix (see Design tokens).
- Each component starts from the cleanest copy the apps already have, renamed and moved onto the kit's tokens, rather than being written fresh. MathBot's is the default: its dashboard, built November 12 to 17, has Reka-based versions of most of the first wave, written to the current standards, with AAA tokens in both color schemes, a contrast test, and a styleguide page that axe checks. Where another app's copy is cleaner, or MathBot has none, that one is the start (see What to build first).
- MathBot adopts the kit first, as the pilot, and MirageGO is left out for now (see Rollout order).
- The kit builds the one Markdown editor, `KitMarkdownEditor`, with a CommonMark dialect and a Discord one: Discord's mentions, emoji and timestamps show by name and are suggested as the person types from the first version, and Kindred's widgets and tables move onto it as Kindred's own extensions (see The Markdown editor).
- TypeScript stays on the standards' `~6.0` and doesn't hold the kit up. TypeScript 7.1, due in late November, moves Vue's type check onto TypeScript itself, but typescript-eslint doesn't support TypeScript 7 yet (8.73.0 still requires below 6.1) and Vue's support for it is an alpha. The kit moves when shared-tooling does, after the apps, since an app on 7.1 reads declarations built with 6.0 but the reverse isn't certain. No app moves to 7.1 in the same pass as it adopts the kit.

From the shared standards, as for every repo:

- ESLint, Prettier and Stylelint from shared-tooling's `lint/web`. The kit holds shared-tooling as a submodule at `shared/`, like every other repo.
- Vitest on jsdom with Vue Test Utils for behavior, its specs in `src/__tests__/` as `*.spec.ts` with the config in `vite.config.ts`, and Playwright with axe for whole pages.
- WCAG 2.2 AAA as the target, AA as the floor where AAA can't be met (shared-tooling's `standards/accessibility.md`).
- The repo is public.

## What to build first

Your apps already contain the same components several times over. The first wave covers those, starting with the ones repeated most. "Starts from" names the copy each component begins as; where it names more than one, the cleanest is chosen when the component is built. Kindred's own components are always among those compared where it has one (its FormField, PageHeader, PagePanel and FormDialog, say), as one of the cleanest apps, though it builds on PrimeVue rather than Reka UI. A copy is checked against the standards as it moves, not taken as it is: MathBot's button hover, which mixed the fill toward its own words, fell to about 6:1 in the light scheme, under AAA. Counts are files that use a component, as of November 18.

| Component | Built on | Starts from | Replaces today |
| --- | --- | --- | --- |
| KitButton, KitIconButton | Native `<button>` | MathBot's BaseButton and IconButton | PrimeVue Button (128 files across Home Library and Kindred); Bulma's `.button` in the Gallery and TarotGen.io; Senpan's `.btn` classes; TarotGen.io's IconButton |
| KitSpinner, KitLoadingOverlay | Plain markup | MathBot's LoadingSpinner; TarotGen.io's LoadingOverlay | LoadingSpinner in Senpan (51 files) and the Gallery; spinning icons in TarotGen.io and Fantasy Dossier; PrimeVue's `loading` spinners; TarotGen.io's LoadingOverlay |
| KitFormField | Label, help, error and required wiring | MathBot's FormField | FormField in Kindred (58 files), Home Library (30) and Senpan (29); Bulma's `.field` markup in the Gallery and TarotGen.io |
| KitTextField, KitTextarea, KitNumberField | Native inputs, Reka NumberField | MathBot's TextField, TextArea and NumberField | PrimeVue InputText, Textarea and InputNumber; Bulma's `.input` and `.textarea`; TarotGen.io's NumberField; Senpan's bare inputs |
| KitDialog, KitConfirmDialog | Reka Dialog, AlertDialog | MathBot's BaseDialog, ConfirmDialog and confirm queue; Kindred's FormDialog for the form; the Gallery's AppDialog for the alert form | PrimeVue Dialog and ConfirmDialog (Home Library; Kindred, mostly through its FormDialog); Senpan's ModalOverlay and ConfirmModal; TarotGen.io's BaseModal and ConfirmDialog; the Gallery's AppDialog; Fantasy Dossier's ModalDialog |
| KitToastHost, `useToast()` | Reka Toast | MathBot's ToastHost, ToastList and `useToast`; TarotGen.io's warning tone | PrimeVue Toast (Home Library, Kindred); Senpan's ToastNotification; the ToastContainers in TarotGen.io and the Gallery; Fantasy Dossier's ToastStack |
| KitPageHeader, KitPagePanel | Plain markup | MathBot's PageHeader and PagePanel, which name only the pages above; Kindred's status line under the title. Crumbs are RouterLinks only where the app has Vue Router, which the kit never imports | PageHeader in Kindred, TarotGen.io, Home Library, the Gallery and Fantasy Dossier; Senpan's SubPageHeader; PagePanel in Kindred and Home Library; Senpan's AdminPanel; Fantasy Dossier's SectionPanel |
| KitAlert, KitEmptyState, KitErrorState, KitLoadingState | Plain markup | MathBot's BaseAlert, EmptyState, ErrorState and LoadingState; the Gallery's flat look for an alert, so it never looks like a toast; Senpan's markup slot for the empty state's message. The error and loading states join because the standard keeps loading, empty and failed apart | PrimeVue Message (Kindred); Home Library's plain `role="alert"` and `role="status"` lines; Bulma's `.notification` in TarotGen.io; the Gallery's AppAlert and EmptyState; Senpan's EmptyState and sticky alerts |
| KitSelect, KitCombobox | Reka Select, Combobox | MathBot's BaseSelect and BaseCombobox, with its fix for Reka's stale active option | PrimeVue Select and AutoComplete; Kindred's SearchPicker; TarotGen.io's BaseSelect, DeckComboBox and SpreadComboBox; the Gallery's TagMultiSelect, a multi-select combobox; native selects in Senpan, the Gallery and Fingerprint Generator |
| KitSwitch, KitSegmentedControl | Reka Switch, ToggleGroup | MathBot's ToggleSwitch, which says its state in words; TarotGen.io's SegmentedControl, which always holds a value, named by a `group` KitFormField's caption | PrimeVue ToggleSwitch and SelectButton; TarotGen.io's ToggleSwitch and SegmentedControl; hand-made switches and button groups in Senpan, Kindred and Fingerprint Generator |
| KitTooltip | Reka Tooltip | MathBot's BaseTooltip | TarotGen.io's Tooltip, the Gallery's AppTooltip |
| KitLightbox | Reka Dialog | The Gallery's, TarotGen.io's or Fantasy Dossier's | The Gallery's AppLightbox, TarotGen.io's LightboxOverlay, Fantasy Dossier's ImageLightbox, Kindred's PhotoLightbox (PrimeVue Galleria) |
| KitTagInput | Reka TagsInput | TarotGen.io's TagInput, the only one on TagsInput | TagInput in TarotGen.io and Home Library |
| KitTermSearch | Reka Combobox | The Gallery's navbar search, its chips inside the box and no list button; KitCombobox's search by the page and its highlight of each answer's first; KitTagInput's chips | The Gallery's TagSearchInput and the TagMultiSelect inside it |
| KitTurnstileWidget | Cloudflare's script, loaded once for every instance | Senpan's, TarotGen.io's or the Gallery's | The same widget in Senpan, TarotGen.io and the Gallery |

The first release, v0.1.0, holds the first six rows but KitLoadingOverlay: the jobs repeated most, and the pieces the rest build on (a dialog's buttons, a field's wrapper). MathBot moved onto it as the pilot while the rest of the wave was built. v0.2.0 adds the next four rows, and what the pilot asked for: a plain button for minor actions, more room in a dialog's footer, a way for an app's tests to see its toasts, and live regions that no test mistakes for an alert. v0.3.0 answers what MathBot's move onto v0.2.0 found: a slot that takes the submit button's place, an info tone an app can color, and no empty box where a slot's content is switched off. v0.3.1 answers what the move onto v0.3.0 found: a form dialog that opens on its first field whatever kind it is, and a quiet button that keeps AAA contrast on hover in an alert. v0.4.0 ships the kit's color pairs as their own entry, so an app's tests measure its colors with the weights the components write rather than copies of them. v0.5.0 drops the default colors: every color token is the app's to set, and the kit names them all. v0.6.0 names every other token too, so an app checks its theme without reading the kit's stylesheet. v0.7.0 finishes the wave with the tooltip, lightbox, tag input, Turnstile widget and loading overlay. v0.8.0 brings the second wave: tabs, popovers and the help tip, menus, pagination, the drawer, the date picker, and the data table on TanStack Table. v0.9.0 answers what MathBot's move onto v0.8.0 found: a menu that leaves the page as it is, row headers in the table and its rows kept while it reloads, a popover a form field can open, and a date picker as tall as the fields beside it. v0.10.0 answers what the move onto v0.9.0 found: a line under an empty table's title, and fields in a popover at the size of every other field. v0.11.0 brings the Markdown editor in its own entry, with its CommonMark and Discord dialects, and the Discord preview (see The Markdown editor). v0.12.0 brings Discord's embeds: the embed editor in Discord's own shape, the embed and message previews, and the color field (see The Discord embed editor). v0.13.0 brings the table's next features: rows that open, filters with their counts, groups, a CSV of the rows matching, resizable columns, and rows as cards. v0.14.0 brings the third wave, its three releases together (see the third wave below). v0.14.1 writes a date's parts in two digits, keeps the pagination to one line on a phone, and says a date out of range is invalid to a screen reader. v0.15.0 answers what MathBot's move onto v0.14.1 found: navigation that finds the page on screen through the app's router and remembers its folds, a file field for an app that sends each file as it is chosen and shows what is saved, an embed editor that leaves out the parts an app doesn't keep, takes the app's words and hands its icons on, the app's icons in the editor's Time popover and the app's words in both editors, a message preview whose avatar axe passes, and a disabled slider a screen reader hears as disabled. v0.16.0 answers what MathBot's move onto v0.15.0 found: navigation that folds at the app's own width, with the app's chevrons and its ungrouped links in place, and a file field that shows it is busy, takes the app's icon and speaks in the app's words. v0.17.0 brings what TarotGen.io's move asks of the lightbox: pinch zoom, an image drawn turned and a fallback file (see What the moves need of the kit). v0.17.1 answers what Home Library's move found: a question asked from inside a dialog opens over it, and a field's input and buttons are pressed over its whole 44 px. v0.18.0 answers what its next pass found: a panel that holds a group of a form's fields, a fieldset named by its heading, and a page header's crumbs pressed over 44 px. v0.19.0 answers what its tables found: a column a narrow table leaves out, and a page turned under the rows that brings the reader back to the pages over them. v0.19.1 answers what its dates found: a dialog that closes on Escape from a date's part, and a calendar a screen reader hears as "Calendar", not "Event Date". v0.20.0 answers what its tags found: suggestions held back until a few letters are typed, and a suggestion pressed after them that goes in as itself. v0.21.0 brings what its last pass asked for: KitRating, a rating in stars, for the book's rating that was PrimeVue's last control there, and a checkbox's, a radio's and a switch's press area at its full 44 px, which that pass's sweep found 2 px short. v0.22.0 shows the Markdown editor's Markdown in place, from a toggle at the toolbar's end, to read or edit as it is stored, and brings what building it found: a task list that keeps its boxes, Markdown pasted as text kept as it was written, and a toolbar that never leaves a tool alone on a row. v0.23.0 types each control's `v-model` as what it hands back, so an app can turn on vue-tsc's `strictVModel` ahead of TypeScript 7.1.

The second wave covers the bigger pieces. Counts are files that use a component, as of November 20.

| Component | Built on | Starts from | Replaces today |
| --- | --- | --- | --- |
| KitTabs | Reka Tabs | MathBot's BaseTabs | Hand-made tab rows. Home Library's LibraryTabs is a row of links to other pages, which is navigation, not tabs |
| KitPopover, KitHelpTip | Reka Popover | Kindred's HelpTip, on PrimeVue's Popover | PrimeVue Popover (Kindred) |
| KitMenu and its items | Reka DropdownMenu | The Gallery's AppMenu and AppMenuItem, already on Reka, and its ThemeMenu for a choice of one | The Gallery's AppMenu and ThemeMenu |
| KitPagination | Reka Pagination | The Gallery's PaginationBar, with its jump to a page; Senpan's, which shows nothing for one page | Senpan's PaginationBar (7 files); PrimeVue's paginator (Home Library, 8 files) |
| KitDrawer | Reka Dialog | Kindred's HistoryDrawer, on PrimeVue's Drawer | PrimeVue Drawer (Kindred) |
| KitDatePicker | Reka DatePicker | No app has a calendar worth porting; the model is Home Library's and MathBot's `YYYY-MM-DD` | PrimeVue DatePicker (Kindred, 4 files); native date inputs (Home Library, MathBot, TarotGen.io, Senpan) |
| KitDataTable | TanStack Table (decided 2026-11-20) | Senpan's DataTable, with its toolbar and pager; TarotGen.io's SortableTh for the sort header's button and `aria-sort` | PrimeVue DataTable (Kindred, 32 files; Home Library, 22); Senpan's DataTable (13); TarotGen.io's sortable tables (8) |

The table's first cut holds what most lists use: sortable columns, a search with its count, pages, selection across the pages, a row's own actions in a column of its own, and the four states. v0.13.0 brings the rest the apps' tables use, each asked for by a prop or a slot, so a list that needs none of it is drawn as before:

- **Rows that open**, from Senpan's DataTable, by a button of their own in the row's first cell rather than a press anywhere on the row, so the row's own buttons and links still work and a screen reader hears what opens.
- **Filters with their counts**, from Senpan's facets: each value with how many rows hold it among those the search and the other filters leave, and, as Home Library's do, a choice no row holds any more lets go rather than leaving an empty table with no reason on screen. With a server's page, the server sends the counts.
- **Group rows**, from Senpan's `groupBy`: a heading row for each group, and the sort within it.
- **A CSV of the rows matching**, from Senpan's export: every row matching, not the page, in the order shown, with a byte-order mark for spreadsheets, and Kindred's rule that words a spreadsheet would run as a formula are kept as text while a number, a negative one too, is left as it is.
- **Resizable columns**, from Senpan's: a drag starts from the width as drawn, and the arrow keys on the edge and a panel of buttons do the same, since WCAG asks for a way without dragging.
- **Rows as cards**, from Kindred's StackTable: below a width the page gives, each row a card with each cell under its heading's name, and the table's roles written out, so a screen reader still reads it as a table.

A date range, a time and a date with a time aren't in the first cut: a range is two pickers, one bounding the other, as Home Library's loans and TarotGen.io's filters already are, and times stay native inputs until an app asks for more. Senpan and Kindred have since asked, so times and date ranges join the third wave. The Markdown editor comes beside the wave, as its own piece (see The Markdown editor).

Components that belong to one app stay in that app, such as Senpan's bingo board, TarotGen.io's spread editor and Home Library's book cover.

The third wave covers what a survey of the eight apps found on November 26, after v0.13.0 and before the apps move further: what two or more apps each build that the kit doesn't have yet, and what the kit's own components lack for the moves to finish. Counts are files that use a piece, as of November 26.

| Component | Built on | Starts from | Replaces today |
| --- | --- | --- | --- |
| KitBadge | Plain markup, in the tones the alerts already use, so no new color token | Kindred's StatusMark, a word and an icon in a tone; TarotGen.io's `.status-tag`, a word and a dot. Its words carry the meaning, never its color alone | Kindred's StatusMark (24 files); Senpan's badge pills (24); TarotGen.io's `.tag`, `.data-chip` and `.status-tag` (about 14); the Gallery's TagBadge and `.tag` (10), whose category hues stay the Gallery's; MathBot's StatusBadge, Home Library's SubjectList and LateNote, and Fingerprint Generator's pills |
| `copyText()`, KitCopyButton | The Clipboard API, its answer through a toast or the button's own words | Home Library's `app/clipboard.ts`, which copies text and HTML; Kindred's ApplicationsView, the one copy that says when it failed | Senpan's `copyToClipboard` and its 14 direct calls (20 files); Kindred (5); TarotGen.io (3), whose ReadingView says it copied when it didn't; Home Library (3); one each in the Gallery and Fingerprint Generator |
| KitSkipLink | A plain link | Kindred's SkipLink, which moves focus to the main region and puts no hash in the address for the router to read | The skip link in each app's shell: MathBot, Home Library, Kindred, TarotGen.io, the Gallery and Fingerprint Generator |
| KitNavList | Links, the current one marked with `aria-current`; RouterLink where the app has Vue Router, as KitPageHeader takes it | MathBot's SectionLayout: groups that fold, a button that folds the list away on a phone | Home Library's LibraryTabs (6 files), links drawn as tabs; MathBot's SectionLayout; Senpan's AdminSidebar, whose items are buttons that call `router.push`; Kindred's console menu |
| KitCheckbox, KitCheckboxGroup, KitRadioGroup | Reka Checkbox, CheckboxGroup and RadioGroup, the groups in a `group` KitFormField | Senpan's PatternPicker, an array model in groups; Kindred's PracticeField, a box with a line under it, and LogEventBoxes, a group with headings; TarotGen.io's CardReportDialog, radios each with a hint | Native checkboxes in Senpan (26 in 14 files), the Gallery (6 in 5) and Fingerprint Generator (5); PrimeVue Checkbox (Kindred, 4); Home Library's three `multiple` SelectButtons; native radios in the Gallery and Senpan |
| KitDisclosure, KitAccordion | Reka Collapsible and Accordion | TarotGen.io's ChangelogDialog; its DeckCardListEditor for opening and closing every part at once | Senpan's three `<details>`, ten hand-made toggles in 8 files and AdminSidebar's sections; TarotGen.io's Accordion and Collapsible (4); Kindred's FoldToggle (3); Fantasy Dossier's SealedJournal and RedactValue; MathBot's VariablePicker |
| KitFileField | A button over a hidden file input, its drop zone a real button | MathBot's PictureList and ImageUpload, which check a file's type and size; Kindred's ApplyView for several files, a cap, previews and Remove | Hidden file inputs in Senpan (8 files, 3 of them drop zones), Home Library (6, with `capture` and `multiple`), Kindred (3) and MathBot (2); the Gallery's UploadView |
| KitDescriptionList | `<dl>`, each term over against what it names | Home Library's `detail-list` | The description lists in Kindred (9 files), MathBot (7, each with its own class), Home Library (4), TarotGen.io (3) and the Gallery (3) |
| KitSlider | Reka Slider | Senpan's EmaSlider, which says its value in words (`aria-valuetext`) and reports one change per drag | Range inputs in Senpan (6 in 3 files) and Fingerprint Generator (1); the Reka sliders in MathBot's ImageCrop (3); PrimeVue Slider (Kindred, 1) |
| KitProgress | Reka Progress | Home Library's QueueProgress, a bar and its counts; Kindred's PageLoading for a bar that can't say how far, still under reduced motion | Home Library's QueueProgress (4); Kindred's McdfPanel and PageLoading; Senpan's two `role="progressbar"` divs; PrimeVue ProgressBar (Home Library, Kindred) |
| `pressed` on KitButton and KitIconButton | `aria-pressed` on the native button, its words unchanged as it turns on and off | The Gallery's GalleryCard heart | `aria-pressed` buttons in Senpan (7 in 3 files), the Gallery (3) and Fantasy Dossier (1), whose words flip with the state; TarotGen.io's favorite star, which no key reaches |
| KitTimeField, KitDateRangePicker, and KitDatePicker with a time | Reka TimeField and DateRangePicker, on the same `@internationalized/date` as KitDatePicker | Senpan's `lib/datetime.ts`, which turns UTC into the person's time and back | `datetime-local` in Senpan (17 in 7 files, 8 of them start and end pairs); PrimeVue DatePicker with a time (Kindred, 2) and its time boxes (4 files); Kindred's report range, behind 7 reports; MathBot's times (3), one of them a range |
| KitReorderList | Move up and Move down, the arrow keys on a handle, and dragging as well | Kindred's ArrangeDialog and `app/arrange.ts`: pointer capture, focus kept on the row moved, a live region that says where it went, scrolling at the edges | Senpan's vue-draggable-plus lists (4 admin tabs), whose handles no key reaches; Kindred's ArrangeDialog (4 files) and GalleryManager; TarotGen.io's Move up and Move down |
| KitSaveBar, `useLeaveGuard()` | Plain markup and `confirm()`; the guard takes the route-leave hook from the app, since the kit never imports Vue Router | MathBot's SaveBar, useSettings and useLeaveGuard: Save and Discard, then saving and saved, and Reload when the record changed elsewhere | MathBot's SaveBar (27 files) and leave guard (3); TarotGen.io's useUnsavedChanges; Home Library's useStaleSave (11) |
| `usePasskeys()`, KitPasskeyList | `@simplewebauthn/browser` (MIT), which the Gallery uses, as a dependency kept outside the bundle; the app passes the calls to its own server, which keeps the challenge and checks every answer | The Gallery's `usePasskeys.ts` and AccountPasskeys: a prompt closed told apart from one that failed, passkey autofill at sign-in, and a list that adds, renames and removes | TarotGen.io's `usePasskeys.ts` (244 lines, with its own base64url conversion), its sign-in and its account settings, which rename through `window.prompt`; the Gallery's `usePasskeys.ts` (106) and AccountPasskeys |

Where an app's copy falls short of a standard, the kit's is built past it rather than copied: Senpan's drag handles, which no key reaches (WCAG 2.5.7), and its cards, `role="button"` divs that call `router.push` where a link belongs; TarotGen.io's favorite star and its copy that reports success when it failed; and the Gallery's color swatches, which show the one chosen by color alone.

What the kit's own components lack, each checked in the kit's source:

- **KitTextField**: a place for an icon or words before and after the box, and a button joined to it (TarotGen.io, 12 files; Senpan's SearchInput, 14; the Gallery, 6; Kindred's GilInput, behind 15); and a password reveal (TarotGen.io, 3; the Gallery, 5).
- **KitTextarea**: growing with its text (Kindred, 18 files; Home Library, 8 of its 9).
- **KitPageHeader and KitPagePanel**: a place beside the title for a KitHelpTip (Kindred's 38 headers, and 91 panels in 46 files), a heading icon (Senpan's ManagerView, SubPageHeader and AdminPanel; Fantasy Dossier's SectionPanel), a line above the title (Fantasy Dossier, 5) and a back link (Kindred, 3). KitHelpTip styles a `<dl>`, as its doc says it holds one (Kindred, 66).
- **KitDialog**: widths beyond two (TarotGen.io's 12, from 26 to 60rem; Senpan's from 340 to 880 px; Home Library's 5; Kindred's 64rem), a dialog that can't be dismissed (the age gates in Kindred and Fantasy Dossier), and no closing while it is busy (Kindred's RollDialog). Its submit button stays enabled, by design, so the 19 forms that Kindred's FormDialog disables change as they move.
- **KitCombobox**: a search the app runs, with a search event, a loading state and its own matching (TarotGen.io's three, the Gallery's TagMultiSelect, Kindred's SearchPicker behind 4); an action inside an option (TarotGen.io's favorite); and a limit on how many are chosen (Kindred, 1).
- **KitSelect**: an `aria-label`, which it drops today, since Reka's root renders nothing to carry it; and options in groups (Senpan's WorldPicker, or KitCombobox's groups).
- **KitMenuItem**: a link (TarotGen.io's 13 router-link items; the Gallery's, whose `router.push` can't open in a new tab).
- **KitButton**: a link to a route (Kindred, 5); and a small and a large size, on KitIconButton too (Kindred's `size="small"` in 35 files and `size="large"` in 6; Home Library's one of each; see Open questions).
- **Toasts**: an action such as Undo, on a toast that stays until it is used (the Gallery, Senpan), and a duration of the app's own (Home Library).
- **`confirm()`**: more than two answers (Home Library's useStaleSave: load the latest, save mine over it, or leave the form; MathBot's Reload).
- **KitDataTable**: a choice of page size (Home Library, TarotGen.io, the Gallery and Senpan), a slot for the app's own buttons in its toolbar (Senpan, 5), and pages over the rows as well as under them (Home Library, 8).
- **KitLightbox**: swiping (TarotGen.io, Kindred, the Gallery), zoom and pan (TarotGen.io, Fantasy Dossier), a slot for the app's own buttons (TarotGen.io's Report), and opening from anywhere with a list and a start (Fantasy Dossier's `useLightbox`, 4).
- **KitSegmentedControl**: several chosen at once (Home Library, 3), unless KitCheckboxGroup serves.
- **KitTabs**: a count after a tab's words (TarotGen.io).
- **KitColorField**: alpha (Senpan, 3).
- **KitMarkdownEditor**: an extension's tools shown only where they apply, and a tool that opens a menu, for Kindred's tables, alignment and widget menu, as its extensions promise (see The Markdown editor).
- **KitDiscordEmbedEditor and KitDiscordMessagePreview**: a message's link buttons (Senpan's announcements, up to 5).

These stay in the apps: MathBot's stat tiles, an icon, a figure and several details for each term, which want a stat tile of the kit's own rather than KitDescriptionItem, until a second app has one; MathBot's DiscordAvatar (4 files); the link cards in Senpan and Fantasy Dossier; Senpan's emoji picker (3); image cropping, each app's used once (MathBot's and Kindred's rectangles, Home Library's perspective); Kindred's photo gallery with its thumbnails; Fantasy Dossier's AVIF picture; and TarotGen.io's spread canvas with its toolbar and context menu.

The third wave comes in three releases, and the moves wait for it, since MathBot, the pilot, needs a piece of each:

1. The controls and small pieces: the checkbox and radio groups, the badge, the disclosure and accordion, the file field, the slider, the progress bar, pressed buttons, the skip link, `copyText()` and its button, the description list, and KitTextField's places and KitTextarea's growth. Built, in v0.14.0, with KitDescriptionItem for the list's rows, and KitTextField's password reveal beside its places.
2. What the kit's own components lack: the dialog's widths and age gate, the page header's and panel's help, icon and line, the combobox's search, KitSelect's label and groups, KitNavList, links in menus, the buttons' links and sizes, toast actions and `confirm()`'s answers, the table's page size and toolbar, and the lightbox's swipe and zoom. Built, in v0.14.0 with the first, and with the segmented control's several at once, the tabs' counts and the color field's alpha. Two things went otherwise than written: the lightbox's zoom is its full size, panned by dragging as well as by scrolling and the keys, with no steps between; and KitCombobox has no action inside an option, since an option takes no focus of its own, so no key could reach one, and axe refuses an interactive element inside another. An app shows such an action, as TarotGen.io's favorite, where the chosen thing is shown.
3. The larger pieces: times and date ranges, the reorderable list, the save bar and leave guard, passkeys, the editor's tools for an extension, and Discord's link buttons. Built, in v0.14.0 with the first two. A moment is RFC 3339 written in UTC and shown in a zone the page may name, as Kindred's venue clock asks; a range of days is two models, `v-model:start` and `v-model:end`, since the apps keep the two ends as two fields, and a start and an end with their times are two pickers with a time, one bounding the other, since two moments side by side in one box wrapped untidily; and a message's link buttons are edited in KitDiscordEmbedEditor through `v-model:components`, in Discord's shape, as the embed is. Each part of a date or time is pressed over the field's height and is at least 24 px wide, the first release's date picker's too; 44 px wide parts were tried and spread a date and time apart. A dragged row is carried with the pointer while the others move aside to make its room, rather than a line drawn where it would land.

## The Markdown editor

Decided on November 18, 2026, from what the apps run today. The standards already settle the editor itself: TipTap 3 with its Markdown package, storing Markdown (`standards/packages.md`). What the kit adds is one editor, with its toolbar, in place of each app's own.

### What the apps have

Counts and versions as of November 18; every `@tiptap/*` package is at 3.34.0.

| App | Editor | How it reads and writes Markdown | Toolbar | Used in |
| --- | --- | --- | --- | --- |
| Kindred | `MarkdownEditor.vue` on TipTap | `@tiptap/markdown`, with a custom `{{widget}}` block, GitHub tables, and aligned text written as HTML | Bold, italic, H2, H3, lists, quote, alignment, link, table tools, a widget menu | 5 places; its Discord messages are a plain text box with a preview of its own (`discordMarkdown.ts`) |
| Senpan | `MarkdownEditor.vue` on TipTap, built without the Vue package and loaded on first use | `@tiptap/markdown` on a `Marked` of its own, with Discord-safe overrides, since the same text is posted to Discord: a bare newline is a line break, `<t:…>`, `<@id>` and `<:n:id>` pass through, underline is off. It patches the package's private `encodeTextForMarkdown` to get there | A heading select, bold, italic, strike, code, lists, link, an emoji picker, quote, divider | 12 admin tabs |
| TarotGen.io | `MarkdownEditor.vue` on TipTap | No `@tiptap/markdown`: `marked` turns Markdown into HTML on the way in and `turndown` back on the way out, short of the standard | Bold, italic, H2, quote, lists, code, a link through `window.prompt` | 3 places |
| MathBot | None: a plain text box with a character count | Its own 270-line renderer (`app/markdown.ts`) previews Discord's Markdown, mentions, emoji and timestamps included | None | The message composer, an embed's description and its fields' values |

### The shape

- **One component, `KitMarkdownEditor`, in an entry of its own** (`@jwill89/shared-components-vue/editor`), which an app loads on first use. TipTap's core, StarterKit, Vue package and Markdown package come to about 136 KB gzipped (measured with rolldown, Vue left out), several times the rest of the kit, so an app without an editor never carries it (`standards/performance.md`).
- **It stores Markdown, and a toolbar sits above the text**, built from the kit's own parts on Reka's Toolbar and Toggle primitives (TipTap's own UI components are for React). Each tool names the extension it needs, so the toolbar shows only what the editor can write. Icons come in through slots, as everywhere in the kit.
- **A `dialect` prop says which Markdown it writes**: `commonmark`, the default, for the apps' own pages, or `discord` for text that is posted to Discord. Each dialect brings its own extensions, its own reader and the kit's own writer. The CommonMark dialect reads through TipTap's Markdown package on a `Marked` of its own, never `marked`'s global instance, which `@tiptap/markdown` falls back to: one dialect's rules would leak into every editor on the page. The Discord dialect reads through the kit's own grammar of Discord's Markdown, the one `KitDiscordPreview` draws with (decided 2026-11-22): Discord's Markdown is a grammar of lines, where each line stands alone, `>` quotes one line and a line after a list is no part of it, so `marked`'s block rules would have to be replaced nearly whole, and one grammar for the editor and the preview keeps the two in step.
- **A `profile` prop narrows a dialect for one field**: `full`; `inline`, marks only, for a Discord embed's title or a field's name; and `plain`, for a footer, which takes no Markdown at all.
- **An app adds its own pieces through an `extensions` prop**: each extension brings its Markdown syntax and, where it has one, its toolbar tool. Kindred's `{{widget}}` block and its tables move onto the kit's editor this way, rather than Kindred keeping an editor of its own (decided 2026-11-18). An extension one app needs stays in that app; one a second app needs moves into the kit.
- **It sits in a KitFormField** like any control (`id`, `describedBy`, `invalid`), and its `limit` counts the Markdown it writes, which is what a server and Discord count, not the text on screen.
- **Its Markdown shows in place, from a toggle at the toolbar's end** (decided 2026-12-04). This is the source view TinyMCE and CKEditor offer, kept in the field rather than in a dialog as TinyMCE's is:
  - It is editable, in the `full` profile, and on unless the app turns it off (`viewToggle`). `view`, with `v-model:view`, lets a page start on it or keep it.
  - The Markdown is a plain text box, the field's control while it shows, and its value is the model as typed. Back in the formatted text, it is read through the dialect's own reading, as a value the app sets, so a switch never changes the value by itself: only an edit does.
  - The formatting tools are off while it shows.
  - A press from the text moves the focus on to the text that shows, and a key leaves it on the toggle.
  - HTML typed outside code is read as each dialect reads it today: the CommonMark dialect takes some of it as formatting and drops the rest, and the Discord dialect keeps it as words. The owner kept it that way: CommonMark does not keep it as words.
  - The CommonMark dialect lost a task list's boxes when it read them. That was fixed first, so a task list typed in the Markdown keeps its boxes once the formatted text is edited.

### The Discord dialect

In the CommonMark dialect, TipTap's Markdown package lets an app's extension bring its own syntax (`markdownTokenizer`, `parseMarkdown`, `renderMarkdown`), which `marked` tries before its own rules. Discord's meanings are the kit's grammar's, checked against Discord's [own article on Markdown](https://support.discord.com/hc/en-us/articles/210298617) and its [message formatting reference](https://docs.discord.com/developers/reference):

- `__text__` is **underline**, not bold: TipTap's Underline, which reads and writes only `<u>`, is extended to read and write `__`.
- `||text||` is a **spoiler**, a line starting `-#` is **subtext**, and `>>>` quotes to the end of the message: a new mark and two new blocks.
- Every newline is a line break; headings stop at level 3; there are no tables, images, HTML, rules or reference links, so the dialect switches those rules off, as Senpan's editor already does.
- **Mentions, channels, roles, custom emoji, timestamps and slash commands** (`<@id>`, `<#id>`, `<@&id>`, `<:name:id>`, `<t:unix:R>`, `</name:id>`) are atoms that write their raw token back and show by name from the first version (decided 2026-11-18):
  - A person sees `@Sam`, `#general`, a role in its own color, the emoji itself, and a time as Discord would show it ("in 2 hours"), never the raw token. A screen reader hears the same name.
  - The app supplies the names, since only it can reach the server: a `names` prop for what the text already holds (as MathBot's preview takes them), and a `suggest(kind, query)` callback the editor calls as the person types, so a server with thousands of members is searched, not listed whole.
  - Typing `@` suggests members and roles, `#` channels, `:` emoji and `/` commands, through TipTap's Suggestion utility (MIT), which its Mention extension is built on, on the kit's own list of choices, which the keyboard drives. A timestamp comes from a toolbar tool: a date and a time, then how Discord should show it.
  - A token whose name the app doesn't know shows as a plain, readable placeholder ("unknown member"), and is still written back unchanged.
- A Discord preview is a second, smaller piece: MathBot's renderer and Kindred's `discordMarkdown.ts` do the same job twice, so MathBot's, the cleaner, becomes the kit's `KitDiscordPreview`, beside the editor, drawing what the kit's grammar reads rather than replacing marks in a string.
- Where the grammar reads otherwise than Discord, noted on November 22: a mark that runs across a line's end (`**a` then `b**`) is left as written, where Discord carries it across, since the editor never writes one; and `:smile:` stays words, since drawing Unicode's emoji by name needs a table of them all, which an app's `suggest` can offer instead.

**How it is tested.** Each dialect has round-trip specs: every construct read and written back unchanged. The kit's Discord grammar is held to Discord's own parser on every construct, and what the editor writes is read by it as the editor shows it, every run of marks included. Discord's own parser, [`@discord/markdown-wasm`](https://www.npmjs.com/package/@discord/markdown-wasm) (MIT, published by Discord), is the test oracle for the Discord dialect: what the editor writes, Discord must read as the editor meant it. At 1.2 MB of WebAssembly it stays a development dependency and never ships.

**The risks, each with its answer:**

- `@tiptap/markdown` calls itself an early release, and its writer rewrites some text as it saves (`_x_` comes back as `*x*`). The round-trip specs catch every rewrite before an app sees it, and the kit takes its new versions one at a time (Dependabot holds it to a pull request of its own, as Reka UI).
- Escaping goes through the package's private `encodeTextForMarkdown`, which Senpan patches. The kit doesn't patch a private function: both dialects write through the kit's own writer, which escapes text only where it would read as Markdown, and hands a node of an app's own to that extension's own Markdown.
- Pasted text has no handling in the package: the editor reads pasted text as its dialect's Markdown and pasted HTML through its own pieces, and copies as Markdown; specs paste both.

**Who adopts it, and when.** It comes after the first wave, beside the second, as its own minor release. Senpan and MathBot first, since both write text that is posted to Discord and gain the most, and each serves the names and suggestions from its own server's data; then Kindred, with its widgets and tables as its own extensions, and its Discord messages on the Discord dialect in place of its plain text box; then TarotGen.io, which leaves its `marked` and `turndown` round trip for the standard's package.

## The Discord embed editor

Decided on November 22, 2026: the kit takes on the embed, the boxed part of a Discord message, since two apps already build one each. It comes in the release after the Markdown editor, on top of it and of `KitDiscordPreview`.

| App | Editor | Preview | Parts it edits |
| --- | --- | --- | --- |
| MathBot | `EmbedEditor.vue` and `EmbedFields.vue`, on the kit's fields | `MessagePreview.vue`, on its own renderer (`app/markdown.ts`) | Title and its link, words, author, footer, color with Discord's own swatches, a large and a small picture, fields side by side or not |
| Kindred | `EmbedEditor.vue` and `EmbedFields.vue`, on PrimeVue | `MessagePreview.vue`, on `discordMarkdown.ts` | Title and its link, words, a line above the title, footer, color, a large and a small picture, fields |

- **`KitDiscordEmbedEditor`** edits one embed as a `v-model` object, in the shape Discord's API takes, so an app posts it as it is: its title and link, words, color as Discord's number, author (`name`, `url`, `icon_url`), footer (`text`, `icon_url`), image and thumbnail (`url`), time and fields. Decided on November 26, 2026, over the flat shape both apps store today: Discord's shape is the published contract a bot posts, and one model is kept rather than two that could disagree, so an app that stores its own shape converts at its edge. Its words and each field's value are KitMarkdownEditors in the Discord dialect, its title and field names the `inline` profile, and its footer and author the `plain` one. Each part counts against Discord's own limit, and the whole embed against its 6,000 characters. The pictures are URLs, as Discord takes them (`attachment://file.png` for an upload among them), and the app's to list, since only it holds them: it passes the choices, and the editor stores the one picked.
- **`KitColorField`** picks the bar's color: MathBot's ColorField, on Reka's color primitives, with Discord's own colors offered. Kindred's color is PrimeVue's picker, so it is the second app to want one.
- **`KitDiscordEmbedPreview`** draws one embed as Discord does: its bar of color, author, title, words, fields in their rows, pictures, footer and time, drawn through `KitDiscordPreview` with the same names. The bar's color is the embed's own, which the kit sets from data, as a role's color in a mention. An app turns a picture's URL into one a browser shows (an upload's, say). **`KitDiscordMessagePreview`** draws the whole message around it, as both apps' previews do: the sender with Discord's App tag, the text, each embed, and the pictures under them.
- Each app's own pieces stay in it: MathBot's picture list and Kindred's channel and role fields.
- MathBot moves first, as with every kit piece, then Kindred, whose move off PrimeVue takes it there anyway.

## Design tokens

- Every color, space, radius, font and shadow a component uses comes from a token, never a hard-coded value. A Stylelint rule enforces it.
- Tokens have semantic names (surface, text, muted, accent, danger, focus ring), not raw colors. Each app sets its colors on them in one file, so TarotGen.io keeps its mystic palette and Fantasy Dossier its vellum.
- Today each app names its variables its own way: `--myst-*` in TarotGen.io; `--seal-*`, `--paper-*` and about 40 other groups in Fantasy Dossier; `--color-*` in Kindred and Home Library, beside PrimeVue's `--p-*`; and plain semantic names (`--surface`, `--text`, `--accent`) in the Gallery, Senpan, MathBot and Fingerprint Generator. Tailwind 4 owns `--color-*`, `--radius-*`, `--text-*`, `--font-*` and `--shadow-*` in the two Tailwind apps. So kit tokens take the `--kit-` prefix, which nothing in the apps uses (decided 2026-11-18).
- The kit's CSS sits in a cascade layer (`@layer kit`), so an app's own styles always win without specificity fights.
- The kit ships no colors, as Reka UI ships none: every color token is the app's to set, in each scheme it serves, so the colors and their contrast are each app's alone (decided 2026-11-19, after the first releases carried a default theme). The kit keeps its structure: sizes, spaces, type, the focus ring's shape, and the washes and hovers it mixes from the app's colors.
- `contrast.ts` names every color token and every pair the components draw, with its floor: 7:1 for words, the AAA level, and 3:1 for a control's border or an icon. Each app runs the pairs in its own colors through `pairRatio()` from the package's `/contrast` entry, where a pair that reaches only AA is a recorded exception. The kit's own run measures them in the playground's colors, which began as MathBot's.

## Accessibility

- Reka UI supplies roles, keyboard handling and focus management. The kit adds a visible focus ring from a token, 44 px touch targets (as Home Library already requires), and `prefers-reduced-motion` handling for every animation.
- Each component has Vitest tests for its behavior, with axe run on what it renders.
- A `playground/` app shows every component in every state, in light and dark. Playwright and axe run against it through `test/a11y`, with axe's AAA rules on (`[...WCAG_22_AA, 'wcag2aaa']`) from the start, as the Gallery's and TarotGen.io's suites already have them, so a regression below AAA fails CI.

## Repo layout and build

- `src/components/` holds the components, one file each (`KitButton.vue`), and `src/__tests__/` their specs, as `standards/testing.md` asks.
- `src/composables/` holds what code calls rather than renders: `confirm()` for KitConfirmDialog, `useToast()` for KitToastHost, and the announcer both toasts and dialogs read out through.
- `src/tokens/` holds the tokens, the color tokens' names and the pairs they meet in.
- `playground/` is a small Vite app for review and for the Playwright and axe runs.
- Vite's library mode builds ES modules plus type declarations (vue-tsc), and one CSS file that apps import once.
- `shared/` is the shared-tooling submodule, for lint and test configs and CI workflows.

## Releases

- Semantic version tags (`v1.0.0`) with a CHANGELOG. Breaking changes only in major versions.
- Apps install the package each release carries: CI packs the build it checked and attaches it to the GitHub release, and an app installs that file by its URL (`npm install https://github.com/jwill89/shared-components-vue/releases/download/v1.0.0/jwill89-shared-components-vue-1.0.0.tgz`). The lockfile pins its hash, nothing is built on the app's side, and no install script runs (decided 2026-11-18).
- Installing the git tag instead (`github:jwill89/shared-components-vue#v1.0.0`) was tried on November 18 with npm 11.20: npm cloned the kit, fetched its `shared/` submodule, installed its development tools and ran a `prepare` build, about 40 seconds on each fresh install, and warned that the script wasn't approved, a warning the MathBot pilot then met in the packed file too. So the package has no `prepare` script any more, and the release file is the only way apps take the kit. Publishing to npm stays open, if Dependabot's updates of the kit are wanted.
- The kit's `shared/` is for its own lint, tests and CI. Nothing from it ships in the package, which holds only the built files, so an app on a different shared-tooling release takes the kit just the same, and each repo moves its own `shared/` when it chooses.

## Rollout order

An app adopts the kit only after its shared-tooling rollout, whose end-to-end suite and axe checks show the swap broke nothing, and never in the same pass as a backend change (decided 2026-11-06). Those suites find elements by role and label, never by a Bulma or PrimeVue class, so they pass before and after.

1. **MathBot first, as the pilot.** The kit starts from its components, so its switch is mostly imports and a token map. It proves the install from a release's file, the `@layer kit` stylesheet and the token mapping before any app's screens change, and its styleguide page and axe checks show that nothing moved. Its move onto v0.14.1 took the kit's save bar and leave guard, color field, skip link, time fields, description lists and Markdown editor, and kept its own section navigation, picture lists, embed editor and message preview where the kit fell short, which v0.15.0 answers. Its move onto v0.15.0 took them all, keeping only its stat tiles, the pictures' alt text, and the crop.
2. **The Gallery and TarotGen.io next.** Both already use Reka UI, and both drop Bulma. Bulma also supplies layout helpers (columns, spacing), which those apps replace with plain CSS at the same time. TarotGen.io's unit tests find about 70 elements by CSS class, some of them on components the kit replaces, so those move to role and label queries first.
3. **Home Library and Kindred.** They replace PrimeVue screen by screen; PrimeVue is removed once its last import goes. Kindred's end-to-end suite covers only its public pages, while 81 of its 141 PrimeVue files are in `views/manage` and `views/staff`, so it gains signed-in tests that reach those first.
4. **Senpan, Fantasy Dossier and Fingerprint Generator.** They swap their hand-written equivalents and map their themes onto the kit's tokens. Senpan's unit tests find about 169 elements by its own CSS classes, so those move to role and label queries first. Its next phase, the Discord bot, is a backend change, so its switch comes before or after that, never with it. Its admins make themes as it runs, checked by its own `lib/wcag.ts`: each must set every kit color token, and the kit's `/contrast` entry can stand in for those checks. Its four tabs that write an embed have no preview, which KitDiscordEmbedEditor brings.

MirageGO is left out for now (decided 2026-11-18). It stays outside shared-tooling (`MirageGO/plans/shared-tooling-rollout.md`, 2026-11-11), so the rule above never lets it adopt the kit, and it has no tokens to map: its colors are written into each component.

### Checked again on December 1, 2026

Each app's code was read again after MathBot's move onto v0.16, to see which gains most and what each move must plan for. The five that gain most have a plan of their own in the app's `plans/kit-rollout.md`: Home Library, the Gallery, Senpan, Kindred and TarotGen.io; the Gallery's and TarotGen.io's hold their move off Bulma too. What the survey found reorders the list above. Home Library went first (decided 2026-12-02, its last PrimeVue control out on 2026-12-04), the Gallery next (decided 2026-12-14), and Senpan after it (decided 2026-12-15); the order after Senpan is proposed here for the owner's word (Open questions):

1. **Home Library, the most for the least.** It drops PrimeVue (58 files; its built table chunk alone is 270 KB) and the kit already holds what it asked for: pages above the rows, page sizes, groups, several choices in a segmented control, `ask()` with three answers. Its 22 specs mount nothing, and its end-to-end suite runs axe on 16 signed-in pages by role. It proves the Tailwind layer line and the move of a palette out of a PrimeVue preset for Kindred.
2. **The Gallery, the lightest page afterwards.** It imports Bulma whole: 724 KB of stylesheet on every page (75 KB gzipped), 678 KB of it Bulma's, for the 117 of Bulma's classes its templates name. With the kit's 138 KB in its place, the page's stylesheet falls from 724 KB to under 190 KB, and from 75 KB to about 32 KB gzipped. It drops about 12 wrappers too, and its tests barely touch classes. Its light focus ring reads 5.6:1, under the kit's 7:1, so the ring takes its link color, and it has no accent of its own, so the kit's accent is its text color, as its primary button is filled today (both decided 2026-12-01). Its admin screens (Upload, Duplicates, Users) gain end-to-end tests first.
3. **Senpan, the most to gain.** 85 of its 130 `.vue` files use a hand-written piece the kit replaces, and the kit closes its gaps: drag handles no key reaches, a sidebar of buttons where links belong, a patched TipTap, embed tabs with no preview. It needs the most preparation: 229 class queries, no admin end-to-end tests, an unlayered reset, admin-made themes, the kit work below, and its order against the Discord bot. That preparation runs while Home Library and the Gallery move, so its own move starts ready.
4. **Kindred, the largest move.** 145 files import PrimeVue, and the kit was built around its needs, but 82 of those files are in consoles no end-to-end test reaches. Its `e2e/server/prepare.ts` can seed a signed-in session, so the tests come first without a backend change. Its wrappers (StackTable behind 32 lists, FormDialog behind 19 forms) move first, so most screens move without their views changing.
5. **TarotGen.io.** It drops Bulma, already cut to the modules it uses (258 KB of stylesheet with its own), and about 15 wrappers, and fixes the favorite star no key reaches and the copy that says it worked when it didn't. It waits for its uncommitted breaking API change, about 70 of its test queries find a kit-replaced part by class, and its editor moves onto the kit's TipTap and `marked` versions in the same step, so the app carries one copy of each.
6. **Fantasy Dossier, in part.** The kit gains it little (about 680 lines) and would flatten its paper: the dialog, the toasts, the lightbox, the skip link and the page header with its line above are worth taking; its panels, seals and redactions stay its own. Its per-character colors are set on `.desk`, which a dialog or toast drawn at the end of `<body>` never reads, so those take the site's colors.
7. **Fingerprint Generator, last if at all.** Three components, and the kit's one stylesheet (138 KB, 22.5 KB gzipped) is twelve times its own; its dense sidebar keeps controls under 44 px by a recorded decision, which the kit's controls would overturn.

### What every move plans for

- **What is uncommitted ships first.** Every app holds an American English sweep, and most of them touch the backend; Kindred's renames `cancelled` in its API and TarotGen.io's `artefact`, each with a migration.
- **The kit's versions.** Vue 3.5.46 or later and Reka UI 2.12.0: Home Library, the Gallery, TarotGen.io, Fantasy Dossier and Fingerprint Generator are on Vue 3.5.45, and the Gallery, TarotGen.io and Fantasy Dossier on Reka 2.11.0.
- **The layer line.** `@layer base, kit;` before any stylesheet, with every unlayered element rule moved into `base`, as MathBot's `layers.css` does. In the Tailwind apps `kit` joins the line `tailwind.css` already has, after `primevue` and before `components` and `utilities`. Bulma goes into `base` whole: the Gallery's plain stylesheet imported with `layer(base)`, TarotGen.io's Sass build loaded with `meta.load-css()` inside `@layer base { }`. Bulma's minireset, Senpan's `* { margin: 0; padding: 0 }` and the apps' `button` and `a` rules all beat the kit otherwise.
- **Bulma leaves with the move.** Only the Gallery and TarotGen.io still use it, and nothing they use it for needs it. Of the classes their templates name (the Gallery 117 in 32 files, TarotGen.io 120 in 65), the buttons, fields, notifications, tags and pagination are the kit's; what is left is a grid (`columns`, `section`, `container`, `level`), spacing (`mb-3`, `mt-4`), type (`title`, `has-text-*`, `is-size-*`) and the table's stripes and hover. That moves into a short stylesheet of the app's own object classes, the standards' other choice of layout (css.md), screen by screen in the same pass as the kit, so each template changes once. Bulma comes out with its last class, and ESLint then refuses `bulma` (packages.md). TarotGen.io's `tokens.css` points 44 `--bulma-*` variables at its `--myst-*` ones and 4 of its files read Bulma's variables; those read `--myst-*` directly, and its `bulma-helpers.css` goes with the helpers.
- **Stacking.** PrimeVue's overlays start at z-index 1000 and Senpan's at 500, over the kit's 30 to 70. While both draw, each app sets `--kit-layer-*` above its own, then back.
- **A color is mapped where it is set.** A custom property is worked out on the element that declares it, so `kit-theme.css` sits on the element that holds the app's colors, which must be `:root` or `<html>` for a dialog or toast at the end of `<body>` to read it.
- **A status color that is a fill.** The kit reads danger, success and warning as words on every surface. Senpan's and Kindred's danger are dark fills with light words on them; Kindred keeps a pink for its words, and Senpan's themes have none, so Senpan works its tones out per theme (its plan, Themes). A danger button keeps its dark fill under light words through `danger-fill`, `danger-fill-hover` and `on-danger` (decided 2026-12-15), apart from the words.
- **Tests before screens.** Class queries move to role and label queries first (Senpan 229, TarotGen.io about 70); screens no end-to-end test reaches gain one first (Senpan's admin, Kindred's consoles, the Gallery's admin); and Home Library, Kindred, Fantasy Dossier and Fingerprint Generator turn on axe's AAA rules before anything moves.
- **44 px controls.** The Gallery's buttons are 34 px, Senpan's about 35: the screens grow a little, as the standards' target asks.

### What the moves need of the kit

None of them a breaking change; the pinch and the two image fields came in v0.17.0, and the rest wait for a later release:

- **`--kit-radius-pill`** (built 2026-12-15, in v0.27.0), valued `var(--kit-radius-full)`, for chrome drawn as a pill: KitBadge, the chips, a tab's count, and the tracks of KitProgress, KitSlider and KitColorField. `--kit-radius-full` keeps the circles: the switch, a radio's dot, the spinner, the thumbs, Discord's avatar. Senpan's chrome is square but its circles round, which one token can't draw.
- **KitBadge names the body face** (built 2026-12-15, in v0.27.0), so a badge in a heading doesn't take the display face at a small size (Senpan's `tokens.css` describes the trap).
- **The playground under a reset** that zeroes every margin and padding, as Senpan's and Bulma's do, so a component that leaves one to the browser shows it (built 2026-12-15, in v0.27.0). Measured with and without it, four of the kit's parts leaned on the browser: KitNumberField's step buttons, KitDataTable's row opener (drawn 56 px wide where no reset took its padding), KitDiscordEmbedEditor's note and the calendar's weekday headings.
- **Pinch zoom in KitLightbox** (decided and built 2026-12-01, in v0.17.0). Until it, a pinch was left to the browser, which zoomed the whole page, the viewer's bar with it. TarotGen.io is made for phones and a pinch into a card is a must (decided 2026-12-01), and the Gallery, Kindred and Fantasy Dossier show pictures on phones too. So the image itself zooms, from its fitted size to four times, about the point between the fingers; one finger pans it while zoomed and swipes only while it isn't; a double tap zooms in at the tap and back; a trackpad's pinch (a wheel with Ctrl held) does the same; and Full size stays as the way by a button and the keys, which WCAG 2.5.1 asks beside a pinch. This widens what was decided on 2026-11-26, Full size with no steps: the pinch joins it, and the zoom buttons and plain wheel stay out. It starts from TarotGen.io's LightboxOverlay, on the pointer events the lightbox already uses, and the end-to-end run pinches with two touches in Chromium.
- **For TarotGen.io's viewer, with the pinch** (decided and built 2026-12-01, in v0.17.0, so LightboxOverlay moves onto KitLightbox): two optional fields on KitLightboxImage, `turned`, to draw a reversed card upside down, and `fallback`, a file to show when `src` fails to load, as a deck's display copy does before it is made (its plan, What the kit's components don't do the same).
- **KitRating** (decided and built 2026-12-04, in v0.21.0), for Home Library's book rating, PrimeVue's Rating, the last of PrimeVue there. A radio group, "No rating" first and then a star a step, each 44 px and named in words, the stars up to the one chosen filled in the accent and the rest outlined in the controls' border color, so it needs no new color token. Chosen over the plan's fallback, a KitRadioGroup of words, which draws no stars, and over a star rating of the app's own.
- **From the Gallery's move** (found and fixed 2026-12-14, in v0.24.0): KitCombobox highlights the first of each answer an app's search hands back, where the Gallery emptied its list between searches; a KitMenuItem that is a link takes the menu's color, not the app's for links; a short crumb starts in line with the title; KitDataTable's count says nothing beside a failed load, and a chip or a code in a card keeps its own width; and the kit's size, count and day formats are exported. Its navbar search, asked for next (2026-12-15, in v0.25.0), became KitTermSearch, and its crumbs' icons KitPageHeader's `crumb-icon` slot; its Account page's picker, which blocks a tag as it is picked, took KitTermSearch's `no-submit` (v0.26.0), which also keeps a combobox's highlight as the mouse leaves the box. Its phone navigation in a KitDrawer found the drawer giving focus back to its Menu button after a move to another page, where the Gallery had put it on the page (v0.27.0). Its media page, whose picture leads it under a hidden h1, asked for the trail without a header (2026-12-15), which became KitBreadcrumbs, the trail KitPageHeader now draws with (v0.27.0).
- **From Senpan's review** (2026-12-15, all 153 Vue files read against v0.26.0 and the fixes after it; besides the four decisions above). Built in order: what is wrong in the kit first, then what Senpan's screens can't be drawn without, then the rest.
  - **Wrong in the kit**, all fixed in v0.27.0.
    - Reka draws a checkbox's box, a radio's ring and a switch's track as buttons, so an app's `button { min-height: 44px }` under a coarse pointer stretches them.
    - An icon slotted into a button keeps an app's margin on Font Awesome's class, and sits off center.
    - The editor's and the Discord preview's headings take an app's `text-transform` on `h1`.
    - KitFormField's hint is a `<p>`, which can't hold the lists a hint in Markdown draws.
    - KitNumberField, KitSwitch and KitColorField can't be named outside a KitFormField: an `aria-label` lands on their wrapper, and none takes `labelledBy` as the date fields do.
    - KitReorderList's keys move focus into a list nested in a row.
    - KitPasskeyList offers Rename where the app's server can't rename.
  - **Senpan's screens need.**
    - KitPagePanel at heading levels 2 to 6, flat as well as raised, for Senpan's 34 form sections and 25 sub-page headers.
    - A place after a panel's or a header's title for badges.
    - KitDialog's title with an icon and a place at its end, a full-screen width and a title hidden from sight, for the Ema designer.
    - KitEmptyState with a message and no title.
    - KitDataTable marking a row (a drawn winner, a finished request), and its search with an icon and its label hidden from sight.
    - KitDisclosure and KitAccordion with buttons beside their headings.
    - KitReorderList across lists (a pattern dragged into another category), nested (the form builder's sections, questions and options) and in a grid, with icons on Up and Down.
    - KitNavList with a count and a status after an item, icons on its headings, and buttons at its end (sign out, a passkey).
    - KitCheckboxGroup and KitRadioGroup with a picture beside each answer, for Senpan's patterns.
    - A card that is a link (KitLinkCard), for the six public lists of cards that are buttons today.
    - KitColorField that must hold a color, shows only its swatch, and draws a color in its place while empty.
    - KitNumberField with any step (`step="any"`), a placeholder and a unit beside the number.
    - KitFileField as a button alone.
    - A toast that tells the page it was closed, and takes its own icon.
    - KitMarkdownEditor's height set by the page, and tools left out.
    - The embed editor's pictures and emoji chosen by the app's own pickers.
    - A label with words after it ("optional").
    - KitBadge in the accent tone.
    - Stat tiles (KitStatTile), which MathBot asked for first.
  - **Tokens for Senpan's look, each valued so no app changes.** A panel title's size, case and letter spacing; a panel's border width; a field's border width apart from a button's; and the face of a small or prose heading apart from a page's.
  - **Later, if asked.**
    - A select's "none" as an empty value.
    - Tabs in a column.
    - A save bar that stays, with buttons of the page's.
    - A copy button's size.
    - A disabled button that still explains itself.
    - A segmented control's option with a note, or an icon alone.
    - Crumbs that are buttons.
    - A rename in place.
- **If the apps ask:** `--kit-radius-media` for picture previews (Senpan rounds pictures but nothing else), and a radius for what holds content apart from controls (Kindred's panels are square and its controls 2 px). Home Library's toasts move to the top (decided 2026-12-02), so the kit gains no bottom placement.

## Open questions

Open since 2026-12-01:

- **The rollout order** after Senpan, which follows the Gallery (decided 2026-12-15): Kindred, TarotGen.io, then Fantasy Dossier in part, and Fingerprint Generator last if at all.

Decided 2026-12-15:

- **Senpan goes next**, after the Gallery, and **before its Discord bot**: the bot's branch carries 34 front-end files that are rebuilt on `main` anyway, and are then written on the kit once.
- **A danger fill apart from its words.** The owner keeps Senpan's and Kindred's look, a deep red danger button under light words in a dark scheme, through two new color tokens every app sets: `danger-fill` and `danger-fill-hover`, with `on-danger` the words on them, in v0.27.0. The one color would have turned their danger buttons light, and no one direction for a hover suits both a light fill and a dark one, so the hover is the app's color too. Danger itself stays the words, edges, icons and washes on every surface. An app that keeps its danger buttons as they were fills them with its danger color and mixes the hover as the kit did (README, Your colors).
- **Senpan's look, kept through the kit** (after a review of all 153 of Senpan's Vue files against the kit). All four of the owner's choices keep Senpan's look, and all four are built in v0.27.0: each new color token ships with the danger fill, so every app sets them in one move. Other apps set each one to the color they draw with today, and look as they did:
  - **Filled success and warning buttons.** Senpan colors a button by what it does: green to confirm (118 uses) and amber for caution (29). The two join KitButton's variants, each built like the danger button, with its own fill, hover and words: `success-fill`, `success-fill-hover`, `on-success`, `warning-fill`, `warning-fill-hover` and `on-warning`.
  - **A field color.** The kit filled its fields with the raised surface, as it fills panels; all 35 of Senpan's saved themes give fields a color of their own. Text boxes, selects and text areas fill with `field-fill`.
  - **A highlight color.** In 31 of Senpan's 35 themes, a color apart from the accent draws its section headings, the rule under a page's title, its fold headings, the table's sort arrow and the upload bar. The kit carries it as `highlight`, held to 7:1 on every surface, since it is words in a title.
  - **Each page's title is its h1.** Senpan's pages drew the site's name as a hidden h1, and each page's title as an h2 in a centered bar with a back button at its start. Each page's title becomes its h1 through KitPageHeader, which gains a centered bar layout with places for buttons at both ends.

Decided 2026-11-26, after the survey:

- **Button sizes.** KitButton and KitIconButton take a `size`, `small` or `large`. A small button is laid out 44 px tall, as every control is, with its fill drawn smaller inside it, so its press area keeps WCAG 2.2's AAA target for every pointer and two of them never overlap: a row of them reads lighter but takes no less room. A large one is drawn taller. Kindred's rule that grows a small control only under a finger (`pointer: coarse`) leaves a mouse below the target, so it stays behind. The drawn heights are tokens beside `--kit-control-height`.
- **Passkeys.** The kit takes the browser's side and the list, starting from the Gallery's copy on `@simplewebauthn/browser`. Each app passes the calls to its own server, which keeps the challenge and checks every answer, so no WebAuthn check moves into the kit. TarotGen.io's rename through `window.prompt` becomes a KitDialog, and a remove asks through `confirm()`. They come in the third wave's third release.

Decided 2026-11-20:

- **Data table.** It is built on TanStack Table (`@tanstack/vue-table`, MIT), which Senpan already uses, as a dependency of the kit kept outside its bundle, with the kit's own markup: a sortable heading holds a button and carries `aria-sort`.
- **A list paged on the server.** The table takes the whole list by default, as the standards ask. It also takes one page the server gives (`total`), for a list too large to send whole, such as the Gallery's tags, TarotGen.io's readings and Kindred's audit log; an app that uses it records the list as a departure in its own `AGENTS.md`.

## Sources

The component counts come from each app's source code in `C:\Web Projects` on November 5, 2026, checked again on November 18, and the third wave's on November 26. The rollout's survey read each app again on December 1, and measured Senpan's 35 saved themes against the kit's pairs with `pairRatio()`.

- [PrimeVue roadmap](https://primevue.org/roadmap)
- [Bulma vs Tailwind CSS](https://devtools-vs.pages.dev/bulma-vs-tailwindcss)
