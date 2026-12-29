# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.32.0] - 2026-12-28

### Changed

- Reka UI is 2.13.1, still pinned to one version. An app that depends on `reka-ui` itself, for its `TooltipProvider` say, moves to 2.13.1 together with this release: on another version npm installs two copies, and the kit's tooltips fail, as they can't find a provider that comes from the other copy.
- KitDatePicker and KitDateRangePicker keep a typed day its month doesn't have, such as 31 November, as it is typed, for the month or year to be typed next. The model is `''` until then, and once focus leaves the field it takes the month's last day. Such a day was changed at once: 31 typed over a day in November came out as 1.
- The Escape that closes a dialog, drawer, menu, popover, tooltip or open list is cancelled as it closes it. A page's own Escape handler on the window that leaves a cancelled key alone (`event.defaultPrevented`) no longer runs for it too.

### Fixed

- Focus going back to the button that opened a dialog, drawer, menu or popover no longer scrolls the page to it.
- A browser's shortcut, such as Ctrl+C or Ctrl+R, works from a part of a date or time, which had swallowed it.
- Backspace in the hour of KitTimeField, or of KitDatePicker with `time`, takes a digit off the hour shown on a 12-hour clock. It took it off the 24-hour one, so 3 PM became 1.
- KitTabs opens a tab clicked with no press before it, as some assistive technology does.

## [0.31.0] - 2026-12-25

### Added

- KitReorderList's switch, "Arrow buttons", at the list's top right, shows and hides the arrow buttons by its rows' handles. `v-model:arrows` keeps the choice, `switch-text` names the switch, and `hide-switch` leaves it out where a page draws one for several lists. A `hint` slot puts words on the same line.

### Changed

- KitReorderList's Up and Down buttons start hidden, for its switch to show; a list that should show them from the start sets `arrows`. Shown, they are arrow buttons drawn with an edge, one over the other beside the row's handle, where they were bare words at the row's far end that didn't look like buttons or say they were for the order. A grid's arrows take the same edge. `upText` and `downText` still put words in place of the arrows.
- KitReorderList's list sits in a frame with the switch over it. The list still takes the class and attributes an app gives.
- KitReorderList's handle says how it moves its row when it is pointed at.
- KitIconButton has an edge unless its `variant` says otherwise, as KitButton does; it was `quiet`, an icon with neither an edge nor a fill, which didn't look like something to press. One that should stay bare sets `variant="plain"`.
- The kit's own buttons that do something have an edge too: KitMenu's trigger, KitAccordion's "Open all" and "Close all", KitLightbox's bar, a toast's action, KitFileField's Remove, KitPasskeyList's Rename and Remove, KitDataTable's column widths, KitTagInput's suggestions, KitSaveBar's Discard, KitColorField's clear button, and what removes a part in the editors. KitDiscordEmbedEditor's button that clears the footer's time stands beside the date, not level with the hint under it. Marks inside something with its own edge stay bare: a field's or a chip's own button, the cross in a dialog's, drawer's or toast's corner, and the Markdown editor's tools.
- A small KitIconButton is drawn as wide as it is pressed, 44 px, so a row of them is spaced as buttons with words are; it was drawn 30 px wide, with 14 px more between two.

## [0.30.1] - 2026-12-25

### Changed

- A page downloads only the components it uses, where one that used any downloaded every component the app uses: the package holds each in a file of its own, for the app's bundler to put where it is needed. What an app imports is the same.

### Fixed

- A dialog's edges, and the edges and words of everything in it, are drawn sharp whatever its size; one an odd number of pixels high or wide was centered between two pixels, which blurred them, its top and bottom edges drawn thicker and fainter than its sides.

## [0.30.0] - 2026-12-25

### Added

- `addresses` on KitMarkdownEditor and KitDiscordEmbedEditor names the words an app puts an address in the place of as it posts, such as `$URL`. In the Discord dialect each is a link, alone or as another's address, where `[Watch]($URL)` was saved escaped (`\[Watch]($URL)`) and Discord showed it raw; and the Link tool takes one in either dialect, where it put `https://` before it.

### Fixed

- KitDiscordPreview and KitMarkdownEditor's Discord dialect read a link whose words hold an address, in angle brackets too (`[at <https://x.y/z>](https://x.y)`), as Discord does: as written.
- KitDiscordPreview and KitMarkdownEditor's Discord dialect end an address where Discord does: at a bracket nothing in it opened, where punctuation or a mark follows, as in `(https://x.y),then` and `(https://x.y)**now**`, and before punctuation with a `*` or `_` after it. All of what followed showed as part of the link.
- KitDiscordPreview and KitMarkdownEditor's Discord dialect read a mark with more signs at one end than the other (`*note**`, `**note***`) as Discord does, the signs too many outside it. It showed as plain words, and a text with one lost its italics once it was edited.

## [0.29.2] - 2026-12-25

### Changed

- In KitMarkdownEditor's Discord dialect, what is typed right after a link stands outside it.
- Code in KitMarkdownEditor can be bold, italic or in a link, as both dialects read it. Making words code dropped every other mark on them.

### Fixed

- KitDatePicker with `time` reads what is typed or picked in the zone the page shows, where one whose `time-zone` changed while it was empty, or while its calendar was open, kept to the zone it was first drawn in: 7:00 PM typed for Tokyo was handed back as 9:00 PM. Parts typed before the change stay as typed, and are read in the new zone.
- KitDatePicker with `time` opens its calendar on the month of the moment it holds, and a day picked keeps its time. A saved moment's calendar opened on today's month, and picking a day there set its time to midnight.
- In KitMarkdownEditor's Discord dialect, a mention, channel, emoji, time or command typed out (`<@id>`, `<t:unix:R>`) goes in as itself and shows by its name, as does one in pasted HTML. It was saved escaped (`\<@id>`), which Discord shows raw. Text saved that way stays words until its last `>` is typed again.
- An address typed in the Discord dialect is a link at once, where one with no space after it, at the end of a message or before a period, was saved escaped (`https\://x.y`) and was no link in Discord. A link follows its address as it is edited.
- A link typed out in KitMarkdownEditor takes its form in either dialect: `<https://x.y>`, `[words](https://x.y)`, and in Discord `[words](<https://x.y>)`. An image typed out in the CommonMark dialect is kept as its source.
- A mark typed in brackets or quotation marks (`(**now**)`), hard inside another (`***both***`), round a mention or code, or round words with one of its own signs in them (`__snake_case__`) takes its form, where its signs were saved as words. What is typed after one inside another no longer carries on in the inner one. `>>>` and a space start a quote to the end of a Discord message as it is typed.
- Discord's Markdown is read as Discord reads it where an address ends in `_`, `*`, `!` or `?`, or holds brackets (`https://en.wikipedia.org/wiki/Go_(game)`). KitDiscordPreview cut such an address short, and KitMarkdownEditor broke it as it saved.
- KitDiscordPreview shows a mention or an address in a link's words as it is written, as Discord does.
- KitMarkdownEditor's Discord dialect keeps the angle brackets of `[words](<https://x.y>)`, which keep Discord from showing a preview, and the address of a link in bold or another mark (`**https://x.y**`), which it wrote as a masked link that Discord shows raw. An address with words straight after it goes in angle brackets, so Discord doesn't read them as part of it.
- KitMarkdownEditor keeps a mention, or an image kept as its source, that is made code, where it was dropped from the text. It is written in the code as it is written alone.

## [0.29.1] - 2026-12-25

### Fixed

- KitReorderList keeps scrolling while a row is held still at an edge of its frame, where it scrolled only as the pointer moved, so a finger can carry a row down a long list. A row picked up near an edge no longer scrolls until it is carried toward it.
- Rows that come or go while one is being dragged in KitReorderList wait until it is let go, and the move is made among the rows as they then are. A card that came was drawn over the grid beside the one in hand, and a row that went could move another in its place.
- KitReorderList reads a moved row by the name it had before the move, where a page names its rows by their place, such as "the cover".

## [0.29.0] - 2026-12-24

### Added

- KitLinkCard, a card that is one link: a picture or an icon, a title, a line about it and the page's own details, with a badge after the title and words at its foot. The link is named by the title alone and pressed anywhere on the card, and leads through RouterLink with `to` or anywhere with `href`.
- KitSelect takes an option whose value is an empty string, for a choice of none ("None", "Any size"), so an app needs no stand-in value for one. Where no option has it, an empty string is still nothing chosen.
- KitReorderList's `layout="grid"`, for pictures and other cards put in order side by side: the arrow keys go across and up and down, the buttons say earlier and later, and a mouse drags a card by what it shows as well as by its handle.

### Changed

- Escape puts back a row being dragged in KitReorderList wherever focus is, and the page doesn't hear that Escape.

### Fixed

- KitNumberField keeps the decimals typed in it where its `formatOptions` give a `maximumFractionDigits` finer than its `step`, where it rounded them to the step: 9.25 typed in a field of up to four decimals was kept as 9, and 1.25 in one stepping by 0.1 as 1.2. The step is then only how far the buttons and keys move the number. Every other field still holds a typed number to its step, so one with no `maximumFractionDigits` of its own keeps whole numbers.

## [0.28.1] - 2026-12-23

### Changed

- TipTap is 3.35.3, still pinned to one version. In KitMarkdownEditor's CommonMark dialect, Enter with the whole of a heading in a list item selected keeps the new line in the list, where it landed below it.
- `@tanstack/vue-table`, which KitDataTable runs on, is 9.3.3 or newer.

## [0.28.0] - 2026-12-17

### Added

- `--kit-save-bar-room`, the room a save bar keeps at the foot of the box it scrolls in while it shows, and `0px` while none does. An app that sets its own `scroll-padding-bottom` on that box, or the `scroll-padding` shorthand, adds it to its own (`calc(1rem + var(--kit-save-bar-room))`), or its rule takes the room away.

### Fixed

- The save bar and the toasts no longer hide the control with focus as a person moves by keyboard (WCAG 2.4.11 and 2.4.12). While a save bar shows, a control tabbed into view lands above it, one on screen under it is scrolled clear as it takes focus, and the field being typed in is scrolled clear when the bar shows or grows over it; focusing the bar's own buttons moves nothing. The toasts move to the screen's foot, above a save bar, while the control with focus lies under one at the top, and back once a control lies under one there; a control too tall to clear keeps them where they hide less of it. A control a press focuses is left where it is.

## [0.27.2] - 2026-12-16

### Fixed

- `formatDay()` writes a day given as RFC 3339's full-date (`2025-01-05`) as that day in every time zone, where west of Greenwich, the Americas among it, it wrote the day before ("Jan 4, 2025"): JavaScript reads a date with no time as midnight UTC. A moment with its time (`2025-01-05T03:00:00Z`) is still written as the day it falls on in the browser's zone, and a day that isn't on the calendar (`2025-02-30`) comes back as it was, as text that isn't a date does, rather than rolling into the next month. KitPasskeyList writes its days through it.

## [0.27.1] - 2026-12-15

### Fixed

- A trail of crumbs ends at its last crumb, where 0.27.0 put a separator after it: KitBreadcrumbs drawn alone, which led nowhere ("Media /"), and KitPageHeader's over its title ("Tags /").

## [0.27.0] - 2026-12-15

Colors of its own for a danger, success or warning button, a field and a highlight: ten new color tokens every app sets.

### Added

- KitButton's `success` and `warning` variants, to confirm and to ask for care, each filled with colors of the app's own: `--kit-success-fill`, `--kit-success-fill-hover` and `--kit-on-success`, and `--kit-warning-fill`, `--kit-warning-fill-hover` and `--kit-on-warning`, among the ten new color tokens below.
- KitBreadcrumbs, the trail of pages above this one drawn alone, for a page with no title on show, such as a picture that leads its page. It is the trail KitPageHeader draws over its title, with the same `crumbs` and `crumb-icon` slot, so the two draw alike; its `label` names it, "Breadcrumb" by default. `KitCrumb` is the same type as before.
- KitPageHeader's `layout="bar"`, a bar across the page with its title centered, a `start` slot for a button at its start, the actions at its end, and a rule in `--kit-highlight` under it; on a narrow page, what stands at either end shares a row over the title.
- `labelledBy` on KitNumberField, KitSwitch and KitColorField, as the date fields take it, for one named by a heading or a cell outside a KitFormField.
- KitPasskeyList's `renamable`, false where the app's server can't rename a passkey, which offers no Rename.
- `--kit-radius-pill`, the radius of chrome drawn as a pill (a badge, a chip, a tab's count, the tracks of a progress bar, a slider and a color field), valued at `--kit-radius-full` as before. An app with square chrome sets it to 0, and keeps its circles round: the switch, the thumbs, a radio's dot, the spinner and an avatar keep `--kit-radius-full`.

### Changed

- Ten new color tokens every app sets, each one an app has used a color of its own for:
  - A danger button fills with `--kit-danger-fill`, and on hover with `--kit-danger-fill-hover`, so it can stay a deep red under light words in a dark scheme, where danger's words must be light. `--kit-on-danger` is now the words on that fill, and danger's own color is left to words, edges, icons and washes.
  - Text boxes, text areas, selects, comboboxes, number, date, time, tag and term boxes, the color field, the pagination's page box and the Markdown editor fill with `--kit-field-fill`, where they took the raised surface.
  - KitPagePanel's title, the heading of a KitDisclosure or a KitAccordion's part and KitDataTable's sort arrow are written in `--kit-highlight`, where they took the text color, and a progress bar draws in it, where it took the accent. It is read on every surface at 7:1.
  - Until an app sets them, its danger buttons, fields and progress bars draw no fill, and its titles and headings fall back to the color of what holds them. To keep them as they were, set `--kit-danger-fill: var(--kit-danger)`, `--kit-danger-fill-hover: color-mix(in srgb, var(--kit-danger) 85%, var(--kit-text))` and `--kit-field-fill: var(--kit-surface-raised)`; `--kit-highlight: var(--kit-text)` keeps the titles and headings, and draws a progress bar in the text color.

### Fixed

- A KitBadge is set in the body face, where it took the face of what held it, a heading's display face among them, at a size it reads badly in.
- An app's base rules for its own buttons and headings leave the kit's alone: a checkbox's box, a radio's ring and a switch's track, which Reka draws as buttons, keep their size under `button { min-height }`; an icon placed in any of the kit's parts keeps no margin, so an app's `button svg { margin-right }` no longer pushes it off center; and a heading in KitMarkdownEditor's text keeps its own case, letter spacing and color under the app's rules for `h1` to `h6`.
- An `aria-label`, or any other attribute an app gives KitNumberField, KitSwitch or KitColorField, lands on the control, where it named nothing on the row around it; the class and style stay on the row.
- KitFormField's and KitCheckbox's hint is a block, so a hint written in Markdown can hold a list or paragraphs, which a paragraph can't.
- KitReorderList's buttons and keys keep the focus on the moved row's own button where the row holds a list of its own, where it went to the first such button inside the row.
- KitDataTable's row opener is 44 px wide, where an app with no reset drew it 56 px wide with the browser's padding on a button. KitNumberField's step buttons, KitDiscordEmbedEditor's note and the calendar's weekday headings set their own margin and padding too, so each is drawn the same under an app's reset as without one.
- KitDrawer closes as a link in it is followed to somewhere in the same tab, and focus stays where the page then puts it. Held in the drawer still open, a page's move of focus to its new content was pulled back in, and given to the drawer's trigger as it closed. A link that opens elsewhere (a new tab, a download, or pressed with a modifier key) leaves it open.
- KitTermSearch and KitCombobox with `search` pass axe while the search runs: their "Searching…" line is an option that can't be chosen, as the empty line is, where a status inside the list failed axe's `aria-required-children`.

## [0.26.0] - 2026-12-15

### Added

- KitTermSearch's `no-submit` leaves out its Search button, for a picker whose page acts on each change to the model, such as a tag blocked as it is picked. The box rounds its end, and Enter in an empty box does nothing.

### Fixed

- KitTermSearch and KitCombobox keep an option highlighted as the mouse leaves the box, so Enter picks it. Reka let go of the highlight as the pointer left the box while the box went on naming the option to a screen reader, so Enter right after the mouse moved away picked nothing.
- Enter with something typed in KitTermSearch, or in KitCombobox with `search`, picks the list's first option wherever none is highlighted, where it picked nothing.

## [0.25.0] - 2026-12-15

### Added

- KitTermSearch, a search made of terms chosen as someone types, each a chip inside the box with typing after the last. The page runs the search and hands back the options; Enter picks the first of each answer, and in an empty box runs the search, as the Search button joined to the box's end does. The page's own buttons go in its `actions` slot.
- KitPageHeader's `crumb-icon` slot draws an icon before each crumb's words, given the crumb and its place, hidden from screen readers so the words alone name the link.

### Fixed

- A small KitButton or KitIconButton is pressed at the corners of its 44 px area too, where its rounded corners left each corner of the area unreached.
- The README's note on a KitHelpTip's list and its section on badges, details and parts that open read as text again, where a broken code fence had drawn them as code since 0.18.0.

## [0.24.0] - 2026-12-14

### Added

- `formatBytes()`, `formatCount()` and `formatDay()`, the ways the kit writes a file's size, a count and a day in the page's language, so an app's own pages write them as the kit's components do.

### Fixed

- KitCombobox with `search` highlights the first option of each answer the app's search hands back, so Enter picks it. Reka highlights one only when the list was empty before, so an answer that replaced another left none highlighted, and an app had to empty the list between searches.
- A KitMenuItem that is a link reads as the menu's other items do, in the menu's text color and not underlined, where it took the app's own rule for links.
- A crumb in KitPageHeader shorter than its 44 px press area starts its words where the area does, so the first crumb lines up with the title under it, where it sat about 10 px in.
- KitDataTable's count says nothing while the list first loads or once it has failed to load, where it read as an empty list ("0 tags") beside the failure.
- In KitDataTable's cards, what a cell holds keeps its own width, where a chip or a code was stretched across the card.

## [0.23.1] - 2026-12-14

### Changed

- KitDatePicker and KitDateRangePicker hand `calendarLabel` to Reka's calendar in a way that passes vue-tsc's `checkUnknownProps`. Nothing an app gives them or gets from them is different.

## [0.23.0] - 2026-12-13

### Added

- `KitSelectOption`, `KitComboboxOption` and `KitTab` can be named with the values they take, as `KitChoiceOption` and `KitSegmentOption` can: a `KitSelectOption<'day' | 'week'>[]` binds to a model of those values alone. Named without any, each is as it was.
- `KitChosen`, the type of what a control that takes `multiple` or `clearable` hands back, for an app's own component that wraps one.

### Changed

- What a control hands back to `v-model` is typed as what it really sends, so an app can turn on vue-tsc's `strictVModel`, a check that Vue's tooling for TypeScript 7.1 always makes. KitSelect, KitFileField, KitDataTable's `page-size` and KitDiscordEmbedEditor's `components` never hand back `undefined`, KitRadioGroup never `null`, and KitCheckbox always a boolean; KitTabs hands back one of its tabs' keys; and KitCombobox and KitSegmentedControl hand back a list only given `multiple`, and KitCombobox `null` only given `clearable`. KitNumberField still hands back `undefined` for an empty box, which a model typed as a number alone can't hold. Nothing changes as the page runs.

## [0.22.0] - 2026-12-04

### Added

- KitMarkdownEditor shows its Markdown in place, to read or edit as it is stored. In the `full` profile, the toolbar's last tool, in its far corner and drawn as Markdown's own mark, switches between the formatted text and its Markdown, in KitDiscordEmbedEditor's editors too. The Markdown is a plain text box that takes the field's id, name and description, and the formatting tools are off while it shows. What is typed there is the value, exactly as typed; once the formatted text shows again, it reads that value through the dialect's own reading, so a switch by itself never changes the value. A press from the text moves the focus on to the text that shows, a key leaves it on the toggle, and the page hears no `blur` while the switch moves the focus. `view` (`formatted` or `markdown`, the type `KitEditorView`) starts an editor on its Markdown, or keeps which one shows with `v-model:view`, and `:view-toggle="false"` takes the tool away. Its icon comes through `tool-markdown`, and its words are `markdown` and `markdownText`. No new color token.
- KitGlyph draws Markdown's own mark (`markdown`).

### Changed

- KitMarkdownEditor's tools wrap in a box of their own inside the toolbar (`kit-markdown-editor__tools`), beside the Markdown toggle, which keeps the bar's far corner.

### Fixed

- KitMarkdownEditor's toolbar never leaves a tool alone on a row where another choice of rows avoids it. Where its tools don't fit in one row, it measures them and chooses where each row starts: as few rows as fit, each starting where a group does wherever it can, with no separator at a row's edge, and the rows as even as they come. Before, the browser filled each row as far as it went, so a toolbar a little narrower than its tools left its last tool, often the link, on a row by itself. The rows are chosen again as the toolbar's width changes, and a row after the first starts with a line break (`kit-markdown-editor__break`). A page that lays nothing out, as in jsdom, keeps the browser's own wrap.
- In KitMarkdownEditor's CommonMark dialect, a task list (`- [ ] to do`, `- [x] done`) keeps its boxes. Each box shows as it is written, ahead of its item's words, and is saved unchanged. Before, a task list loaded from saved text was saved with its boxes gone and its words pushed onto a line of their own, drifting further at each save, and one pasted in vanished altogether.
- In KitMarkdownEditor, Markdown pasted as text keeps what it was written as, in either dialect. A numbered list is read as the dialect reads any text, where its marks and task boxes went in as words and were saved escaped (`1. \*\*bold\*\* first`). A quote or a list pasted into a line outside one goes in whole, where a quoted list lost its quote, and a list pasted after words lost its first item's bullet, its words joining the line. A code span holding backticks keeps them, and a mark the text escaped (`\*not\*`) stays escaped, where both were read again as marks.

## [0.21.0] - 2026-12-04

### Added

- KitRating, a rating in stars, in a `group` KitFormField: a radio group, "No rating" first and then a star a step up to `max` (5 by default), its value the stars given and 0 for none. Each star is pressed over 44 px and named in words for a screen reader (`starLabel`, "3 stars"), the group is one stop for Tab and the arrow keys choose, and the stars up to the one chosen are filled in the accent and the rest outlined in the controls' border color, so a rating never rests on color alone. No new color token. An app's own star goes in the `star` slot.
- KitGlyph draws a star, filled (`star`) or outlined (`star-outline`).

### Fixed

- A checkbox's box, a radio answer's ring and a switch's track are pressed over the full 44 px round them, as they were meant to be: the press area was measured from inside the control's border, so it fell 2 px short, and 4 px round a chosen radio's thicker ring. In a column of checkboxes or radio answers the press areas now meet, where a 2 px line between two rows reached neither.

## [0.20.0] - 2026-12-03

### Added

- KitTagInput's `suggestAfter` holds its suggestions back until that many characters are typed, for a long list in no order of likelihood, such as every author in a library from A; by default they still show before anything is typed.

### Fixed

- A KitTagInput suggestion pressed, or reached by key past the chips, goes in as itself, where the letters typed toward it went in first and the suggestion was gone: leaving the field adds what was typed, and a move within it, to a chip's Remove or a suggestion, no longer does.

## [0.19.1] - 2026-12-03

### Fixed

- A dialog closes on Escape while the focus is in a date's or a time's part, as it does from any other field: KitDatePicker, KitDateRangePicker and KitTimeField let an Escape pressed in a part go on to the dialog around them, where Reka's part cancelled it and the dialog stayed open. Every other key is still the part's own.
- A date's calendar is "Calendar" to a screen reader, with the month it shows, where Reka's default called it "Event Date": KitDatePicker and KitDateRangePicker name it, and `calendarLabel` names it otherwise.

## [0.19.0] - 2026-12-03

### Added

- A KitDataTable column takes `hideBelow`, a length in `px`, `rem` or `em`: where the table is narrower than that, the column isn't drawn, for a lesser column a phone has no room for. The search, the filters, the sort and a CSV still read it.

### Changed

- With `pagesAbove`, a page turned from the pages under KitDataTable's rows brings the pages over them into view, with the focus on the same control there (Next for Next, else the page now shown, or on a phone, which shows no page's own button, Previous), so the new page reads from its first row. It had left the reader at the foot of the new page. A page turned from over the rows stays as it was.

## [0.18.0] - 2026-12-03

### Added

- KitPagePanel takes `fieldset`, for a panel that holds a group of a form's fields: it is a `<fieldset>`, named by its heading and described by its line, so a screen reader says the group's name as it goes into any field in it. It looks as a section panel does, its help, icon, actions and footer with it.

### Fixed

- A crumb in KitPageHeader's trail is pressed over 44 px each way, as WCAG 2.5.5 asks of a link that isn't in a sentence, where it was the height of its words. Its words are drawn as they were, so the trail stands taller over the title.

## [0.17.1] - 2026-12-02

### Fixed

- A question asked through `confirm()` or `ask()` from inside an open KitDialog opens over it. It opened under the dialog, where it couldn't be pressed, whenever the dialog was mounted after KitConfirmHost, as a page's dialogs are in an app whose pages load after its root. KitDialog's alert form now sits one above `--kit-layer-dialog`.
- KitTextField's box, KitNumberField's number and its − and + buttons, KitCombobox's input and the button that opens its list, and KitTagInput's input are each pressed over the field's whole 44 px, lying over the top and bottom of its edge, where they were 42 px within it. The fields look as they did.

## [0.17.0] - 2026-12-02

### Added

- KitLightbox zooms its image, up to four times its fitted size, under a pinch or a trackpad's pinch, where a pinch had zoomed the whole page. A double tap or a double click zooms in at that point and back out, and a drag pans the zoomed image.
- An image in KitLightbox may be drawn upside down (`turned`), and may name a `fallback` file, shown when its own fails to load.

### Changed

- Adopted the shared American English standard: the kit's default labels now read in American English, so the Discord embed editor's `fieldInline` label is "Field N beside its neighbors" and its color preset "Grey" is "Gray" (an app that sets its own `words` is unaffected).
- The spinner's `kit-spinner--labelled` modifier class is `kit-spinner--labeled`; an app that styles the old class must follow. No exported name, prop, event, slot or CSS custom property changed.

### Fixed

- A click on a picture at full size no longer closes KitLightbox.

## [0.16.1] - 2026-11-30

### Changed

- Reka UI is 2.12.0, and TipTap 3.35.1, each still pinned to one version.
- A toast is read to a screen reader by Reka's own announcer, which Reka 2.12 no longer hides: a `role="alert"` live region beside the toasts, heard from an open dialog too. The kit's announcer no longer reads toasts, so none is read twice; it still reads the kit's own messages, a copy, a move or a save among them. An app's test that finds an alert by its role alone finds Reka's while a toast shows.
- A success or an info toast is read when the screen reader next pauses (Reka's `background`), and an error or a warning at once (`foreground`), as the kit's own announcer read them; every toast had been raised as `foreground`.

## [0.16.0] - 2026-11-30

### Added

- KitNavList folds behind its button below `foldBelow` of the window's width, `40rem` by default, so an app folds it where its own layout changes, and draws the app's chevron (`chevron` slot) on that button and on each folding heading.
- KitFileField shows it is busy while the app sends what was chosen (`busy`): its button shows a spinner, and it takes nothing more until done. Its button takes the app's icon (`choose-icon`), and every word it writes is the app's to change (`words`, over `FILE_FIELD_WORDS`), so a field that takes pictures can say so.

### Changed

- KitNavList keeps a link with no `group` in its own place among the groups, where every such link was gathered at the first one's place.

### Fixed

- A foldable KitNavList draws each heading once: 0.15.0 drew a folding heading's words a second time under its button.

## [0.15.0] - 2026-11-30

### Added

- KitNavList, in an app with Vue Router, marks the link holding a page under it as well as the one leading to it (a ticket's page under Tickets, `aria-current="true"`), the deepest where several hold it; `exact` keeps a link, such as an overview's, to its own page. The group holding the page on screen opens on each move into it, and the rest stay as the person left them, kept in the browser under `remember`. A folded heading that holds the page on screen is marked as its link would be, and described as holding it (`holdingText`). On a phone its button names the page on screen after the list, and the list folds away once another page is chosen.
- KitFileField hands the files it takes to an `add` event, so an app that sends each file as it is chosen binds no model and keeps its own list, which `held` counts against `max-files`. It lists the files already saved (`saved`, with each one's picture where it has one) above those chosen, each with a Remove that asks the app to take it out (`removeSaved`); a field of one shows its saved file until another is chosen.
- KitDiscordEmbedEditor offers none of the parts an app keeps none of (`omit`, by their places in Discord's shape: `author.url`, `timestamp`, `footer.icon_url`), leaving what the embed holds there as it is.
- KitDiscordEmbedEditor writes the app's words in place of any or all of its own (`words`, over `DISCORD_EMBED_EDITOR_WORDS` from the `/editor` entry), so a page that writes "color" reads as one; and hands the app's icons on to every control inside it, through the slots those take: its Markdown editors' `tool-<name>`, its date pickers' `open-icon`, `previous-icon` and `next-icon`, its selects' and color field's `chevron` and `check`, and the color field's `clear`.
- KitMarkdownEditor writes the app's words in place of any or all of its own (`words`, over `MARKDOWN_EDITOR_WORDS` from the `/editor` entry): its tools' names, its link and Time popovers, its count and what a screen reader hears; and KitDiscordEmbedEditor hands such words on to its Markdown editors (`editorWords`).
- KitMarkdownEditor draws the app's icons in its Time popover's date picker and select, through the slots those take (`open-icon`, `previous-icon`, `next-icon`, `chevron`, `check`).

### Changed

- KitFileField reads its pictures' previews into `data:` addresses, which a content security policy of `img-src 'self' data:` allows, where it refused the `blob:` ones.

### Fixed

- KitNavList, in an app with Vue Router, opens the group holding the page on screen, where every group started folded unless the app set `current`.
- KitDiscordMessagePreview's sender's picture, whose name is written beside it, is presentation; Reka drew it as an image with no name, which axe refuses once it loads.
- A disabled KitSlider says so to a screen reader (`aria-disabled`), where Reka only took its thumb out of the tab order.

## [0.14.1] - 2026-11-30

### Changed

- A date's and a time's day, month, hour and minute show in two digits ("03", "09"), so the parts take even room and the separators sit close, and the part being typed in is filled with the accent, where it was washed and ringed. In KitDatePicker, KitDateRangePicker and KitTimeField.
- KitPagination keeps to one line on a phone's width: Previous and Next show their icons alone, still named by their words, and where the list stands ("Page 3 of 20", `positionText`) takes the page numbers' place, where Next wrapped onto a line of its own.
- KitReorderList puts a row's Up and Down on a line of their own under its words where the row is too narrow for both, where the words were squeezed.

### Fixed

- A date or time outside a field's `min` and `max` is said to be invalid to a screen reader, part by part, and drawn with the error's edge, in KitDatePicker, KitDateRangePicker and KitTimeField; the kit's own binding had wiped what Reka sets.

## [0.14.0] - 2026-11-27

### Added

- KitCheckbox, a box to tick with its words as its label, a `hint` and an `error` under them, and a dash while it is partly ticked (`'indeterminate'`).
- KitCheckboxGroup, the boxes that answer one question, its value the list ticked in the options' order; and KitRadioGroup, one answer of several, which may start with none chosen. Each sits in a `group` KitFormField, takes `options` (`KitChoiceOption`) with a `hint` under any of them, gathers options with a `group` under that heading, and lays them side by side with `inline`.
- KitSlider, a number chosen along a track in a `group` KitFormField, its value said in words with `valueText`, changing as it moves and firing `commit` once a move is done.
- KitFileField, files chosen through the device's picker or dropped on a zone (`drop`), in a `group` KitFormField: what it takes (`accept`, as `KitFileKind`s; `maxSize`; `maxFiles`) said under its button, a file refused in words saying why, each file listed with its size and a Remove button that names it, and pictures shown small with `previews`.
- KitTextField's places: words or an icon before and after the box, read with it (`before`, `after`), and a button joined to its end (`button`); and `revealable`, a Show password toggle on a password box. Its `class` and `style` go to its edge, and every other attribute to the box.
- KitTextarea's `grow`, which grows the box with its text from `rows` lines to `maxRows`.
- `pressed` on KitButton and KitIconButton, which makes either a toggle that says whether it is on and fills with the accent while it is; their icon slots are given `pressed`.
- KitBadge, a word on a thing's state or kind, in an alert's tone (`KitBadgeTone`) or none, with an icon from the app.
- KitDescriptionList and KitDescriptionItem, a record's details as terms beside what they name, each term over its value where the list is narrow.
- KitDisclosure, a part that opens under a button, in a heading where asked; and KitAccordion, parts one under another (`KitAccordionItem`), several open at once with `multiple`, with Open all and Close all (`toggleAll`). A closed part stays in the page, for the browser's find in page.
- KitProgress, how far a long job has got, in words with `valueText`, or a bar that moves while it can't say.
- KitCopyButton, which copies its text and says how it went; and `copyText()`, which copies text, and markup beside it, and answers whether it did.
- KitSkipLink, the link past an app's header to its main content.
- KitNavList, a list of links to one part of an app's pages (`KitNavItem`), the page on screen marked, its groups folding under their headings with `foldable`, folding away behind a button on a phone, or laid in a row with `horizontal`.
- KitPageHeader's and KitPagePanel's `help` slot for a KitHelpTip beside the title, `icon` slot before it, and `eyebrow`, a short line over it; and the header's `back`, a link to the page someone came from. KitHelpTip lays out a short list of terms (`<dl>`).
- KitDialog's `width`, from `narrow` to `widest` (`KitDialogWidth`), with `--kit-width-dialog-narrow` and `--kit-width-dialog-widest`; and `persistent`, a dialog that closes only by its own buttons.
- `ask()`, a question with more than one way to go ahead (`KitQuestion`, `KitAnswer`), through the same host as `confirm()`; and KitConfirmDialog's `answers`.
- A toast's `action`, such as Undo, on a toast that stays until it is used or dismissed, and its own `duration` (`KitToastOptions`, `KitToastAction`); and `setToastDurations()`, how long each tone's toasts stay.
- KitCombobox's `search`, a search the page runs, with `loading` and `loadingText`; and its `max`, the most that may be chosen, counted under the box.
- KitSelect's options under their headings (`group`), and an `aria-label` on its button.
- `size` on KitButton and KitIconButton, `small` or `large` (`KitButtonSize`), with `--kit-control-height-small` and `--kit-control-height-large`; a small button is still pressed over 44 px. KitButton's `to`, a link to a page of the app's own.
- KitMenuItem's `to` and `href`, which make it a link.
- KitDataTable's `pageSizes`, a choice of rows on a page (`v-model:page-size`), with `pageSizeLabel`; `pagesAbove`, its pages over the rows as well; and the `toolbar` slot.
- KitLightbox's swipe between images on a touch screen, its image panned by dragging at full size, and the `actions` slot; and `openLightbox()`, `closeLightbox()` and KitLightboxHost, the app's one viewer opened from anywhere.
- KitSegmentedControl's `multiple`, several chosen at once.
- A tab's `count`, shown after its words.
- KitColorField's `alpha`, a see-through color as `#rrggbbaa`.
- KitTimeField, a time of day typed in its parts, as `HH:mm`, or `HH:mm:ss` with `seconds`, in a `group` KitFormField.
- KitDatePicker's `time`, a date with a time of day, its model then a moment in RFC 3339 written in UTC, shown and typed in `timeZone`, the browser's by default, whose short name follows its parts; and `hourCycle`, on KitTimeField too.
- KitDateRangePicker, a run of days typed or picked from a calendar, its ends `v-model:start` and `v-model:end`, each end's parts a group of its own (`startLabel`, `endLabel`). A start and an end with their times are two KitDatePickers with `time`, the end's `min` the start.
- KitReorderList, a list put in order by each row's Up and Down buttons, the arrow keys, Home and End on its handle, or a drag of the handle, the row in hand following the pointer and the rows it passes moving aside to make its room; the focus goes with the row, and each move is read out (`move`).
- KitSaveBar, the bar a form saves from, held at the screen's foot, through unsaved, saving, saved and a conflict with Reload (`KitSaveState`), with `--kit-layer-sticky`; and `useLeaveGuard()`, which asks before unsaved work is left, by the browser's prompt and, given the router's `onBeforeRouteLeave`, through `confirm()` (`KitLeaveGuardOptions`, `KitLeaveGuard`).
- `usePasskeys()`, a passkey's sign-in and adding through the app's own two calls to its server, a closed prompt resolving to nothing (`KitPasskeySignIn`, `KitPasskeyAdd`), and `passkeyFailure()`, why the browser's side failed (`KitPasskeyFailure`); and KitPasskeyList, an account's passkeys (`KitPasskey`), renamed in a dialog and removed once asked. They run on `@simplewebauthn/browser`, now a dependency.
- KitMarkdownEditor's extensions bring `tools` as well as a `tool`, standing as a group of their own, each shown only where it `applies`, and any a `menu` of items (`KitEditorMenuItem`), after which the focus goes back to the text.
- A message's link buttons: KitDiscordEmbedEditor's `v-model:components`, each button's words, link and emoji, up to `maxButtons`, and KitDiscordMessagePreview's `components`, in Discord's shape (`KitDiscordActionRow`, `KitDiscordLinkButton`, `KitDiscordButtonEmoji`), with `DISCORD_BUTTON_LIMITS`, `actionRows()` and `linkButtons()`.

### Changed

- KitTextField is drawn as an edge round its box, where it was the box alone: its focus ring and its error's mark are on the edge.
- KitLightbox's Full size button fills with the accent while it is on, as every toggle now does.
- A dialog doesn't close while it is `busy`, by its Close button, Escape or a press outside, where only Cancel waited before.
- KitConfirmDialog's `confirmLabel` may be left out where `answers` are given.
- KitDatePicker's parts are each pressed over the field's whole height and at least 24 px wide (`--kit-width-date-part`), where a one-digit part was narrower; the part being typed in is marked within it, clear of the field's border and the separators.
- An editor tool's `run` may be left out where it has a `menu`, and each extension's tools stand in a group of their own, where they shared one.
- KitMarkdownEditor's Time tool and KitDiscordEmbedEditor's time in the footer each take a date with its time in one KitDatePicker, where a date picker stood beside a browser's own time box.

## [0.13.0] - 2026-11-26

The table's next features: rows that open, filters with their counts, groups, a CSV of the rows matching, columns to resize, and rows as cards.

### Added

- KitDataTable's rows that open: a `detail` slot shows more under a row, opened by a button of its own in the row's first cell, with the rows open as `v-model:expanded` and the button's chevron from the `expand-icon` slot.
- KitDataTable's filters: a column marked `filter` offers its values over the table, each with how many rows hold it among those the search and the other filters leave, as `v-model:filters`; `values` gives a column whose rows hold several, and `facets` the counts a server made for its page. A choice no row holds any more lets go.
- KitDataTable's groups: `groupBy` keeps rows that share a field together, under a heading row the `group` slot can draw, and sorts within each group.
- KitDataTable's CSV: `csv`, the file's name, adds a button that saves every row matching, in the order shown, each column as its `csv` or its text, with words a spreadsheet would run as a formula kept as text. With a server's page the button sends `download`, and `exportCsv(rows)` saves the rows the page fetched. `toCsv()`, `csvCell()` and `downloadCsv()`, with the `KitCsvValue` and `KitFacet` types, make and save one elsewhere.
- KitDataTable's column widths: `resizable` gives each heading an edge to drag or move by the arrow keys, and a "Column widths" panel of buttons that does the same, as `v-model:widths`.
- KitDataTable's cards: `stackBelow` shows each row as a card, every cell under its heading's name, where the table is narrower than the length given.
- The labels the new parts read, each with its default: `anyText`, `noGroupText`, `csvLabel`, `widthsLabel` and `detailLabel`; and the `csv-icon` slot.

### Fixed

- KitDataTable's headings' line runs under the selection boxes' column too, where it was a row's lighter line.

## [0.12.0] - 2026-11-26

Discord's embeds: an editor, in the shape Discord's API takes, a preview of one, and a preview of the whole message; and a color field.

### Added

- KitDiscordEmbedEditor, in the `/editor` entry, which edits one embed as a `v-model` in the shape Discord's API takes (`KitDiscordEmbed`): its title and link, words, author with their link and picture, color, large and small pictures, fields side by side or not, and footer with its picture and time. Its words and each field's value are written in the Markdown editor's Discord dialect, its title and field names on one line; each part counts against Discord's limit, and the embed against its 6,000 characters. The app passes the pictures to choose from, by URL as Discord takes them, and what a check found wrong, by each part's place in Discord's shape.
- KitDiscordEmbedPreview, one embed drawn as Discord draws it: its bar of color, author, title and link, words, fields in Discord's rows, pictures, footer and time; and KitDiscordMessagePreview, the whole message from a bot, with Discord's App tag, its text, its embeds and the pictures under them. `picture` turns a URL no browser shows, such as an upload's, into what to draw.
- KitColorField, a color as `#rrggbb` picked from an area, a hue, the presets offered or a hex typed, with `DISCORD_COLORS`, Discord's own, to offer; and `--kit-width-color-field`, how wide its button grows.
- `DISCORD_EMBED_LIMITS` and `discordEmbedLength()`, to check an embed against Discord's limits as the editor counts it.

### Changed

- KitDiscordPreview edges code and spoilers as well as washing them, so they show inside an embed, whose own surface is the same as the wash.

## [0.11.0] - 2026-11-22

The Markdown editor, with a dialect for Discord, and a preview of Discord's Markdown.

### Added

- KitMarkdownEditor, the one Markdown editor, in an entry of its own, `@jwill89/shared-components-vue/editor`, so a page with no editor never carries it. Formatted text on screen and Markdown in its model, with a toolbar of what its dialect can write, Markdown typed straight in taking its form, and pasted text read as Markdown. Its `commonmark` dialect writes text escaped only where it would otherwise read as Markdown, so `snake_case`, `&` and `<` stay as typed. Its `discord` dialect writes Discord's own Markdown: an Underline button and `__` for underline, bold always as `**`, spoilers, subtext and a quote to the end of the message, every line its own; mentions, channels, roles, emoji, times and commands shown by the names the app gives, suggested as `@`, `#`, `:` or `/` is typed, and a time put in from a date, a time of day and how Discord should show it. The `inline` profile takes marks only, on one line, for an embed's title, and the `plain` profile no Markdown at all, for its footer. An app adds its own pieces, each with its Markdown and its tool. It sits in a `group` KitFormField, and its `limit` counts the Markdown it writes.
- KitDiscordPreview, Discord's Markdown drawn as Discord draws it, by the same names, a role's mention with a dot of the role's color; `inline` reads marks only, as Discord does in an embed's title. The `KitDiscordNames` type comes with it.
- KitPopover's `closeAutoFocus` event, which comes as focus goes back to its control, and which a page prevents to send focus elsewhere.

## [0.10.0] - 2026-11-20

A line under an empty table's title, and fields in a popover drawn at the size of every other field.

### Added

- KitDataTable's `emptyMessage` and `noMatchMessage`, a line under its empty and nothing-matching states' titles.

### Fixed

- A field in a KitPopover draws at the size of every other field, where it took the popover's small text; the popover is drawn at the body's size, whatever its control sits in, and a KitHelpTip's note stays small.

## [0.9.0] - 2026-11-20

A menu that leaves the page as it is, a table whose rows have headers and stay while it reloads, a popover a form field can open, and a date picker as tall as the fields beside it.

### Added

- KitDataTable's `rowHeader` column, whose cells name their rows, as a screen reader reads with every other cell; and the `empty-icon`, `no-match-icon` and `error-icon` slots for its states' icons.
- KitPopover's `id`, which gives its trigger a form field's id, so the field's label names a trigger that is the field's control.
- KitMenu's `modal`, which hides the page from screen readers and holds focus in the menu while it is open.

### Changed

- KitMenu leaves the page as it is while open, where it hid the page from screen readers and so failed axe; its plain items line up with its label, the check's room kept for a choice's items.

### Fixed

- KitDataTable keeps its rows while it reads the list again, marked busy with a line that says it is loading, where it swapped them for the loading state.
- KitDatePicker stands as tall as a text box beside it, where it was 2 px taller.

## [0.8.0] - 2026-11-20

The second wave: tabs, popovers and the help tip, menus, pagination, the drawer, the date picker and the data table.

### Added

- KitTabs, a page in parts with a row of tabs over the chosen one's part: the arrow keys move along the row and Enter chooses, so passing a tab opens nothing. The chosen tab is raised, edged and underlined, not only colored.
- KitPopover, a small panel opened by a press of the control beside it, for a note or a few controls of its own, named by its control's words; and KitHelpTip, a question mark beside a title, named "About" and its topic, that opens a short note.
- KitMenu, the actions a row has no room for behind one button, with KitMenuItem, KitMenuLabel, KitMenuSeparator, and KitMenuRadioGroup with KitMenuRadioItem for a choice of one. It reads like an open select's list, and an action that can't be undone is drawn in the danger color.
- KitPagination, the pages of a long list: Previous, the page numbers around the one shown with the first and last always there, Next, and past a few pages a box that goes straight to one. It shows nothing for a single page.
- KitDrawer, a modal the full height of the screen against one side, with its title and footer in view while its body scrolls.
- KitDatePicker, a date typed in its parts or picked from a calendar, as `YYYY-MM-DD`, held between `min` and `max`, in a `group` KitFormField.
- KitDataTable, the one table a list of records sits in: given the whole list it searches, sorts and pages it itself; a sortable heading is a button that says which way it sorts; loading, failed, empty and nothing matching show in the rows' place; `selectable` selects rows across the pages; and wider than its panel, it scrolls inside its frame. Given one page and the count of every row, it leaves all three to the server. The `KitColumn` and `KitSort` types come with it.
- `--kit-width-popover` and `--kit-width-drawer`, for an app that sizes a popover or a drawer otherwise.

## [0.7.0] - 2026-11-20

The rest of the first wave: the tooltip, the loading overlay, the lightbox, the tag input and the Turnstile widget.

### Added

- KitTooltip, a short note on a control, shown on hover and on focus and gone on Escape, which adds to the control's name and never stands in for it. It needs Reka's `TooltipProvider` once at the app's root.
- KitLoadingOverlay, a cover over a region while something it started must finish: the content can't be reached or pressed and is marked busy, a panel says what is under way, and focus that was inside waits on the panel and goes back afterwards.
- KitLightbox, images one at a time as large as the screen allows, named by each image's description: the arrow keys and its buttons move through several, "Full size" shows one at its own size, and a bar holds the caption, the place among the rest and a link to the original.
- KitTagInput, a list of short words typed into a field: Enter or a comma adds one, each shows as a chip with its own Remove button, and suggestions add one with a press.
- KitTurnstileWidget, Cloudflare Turnstile's check against bots, its token the model. Cloudflare's script loads once for every widget, admitted by the page's nonce, and the widget says so when it can't load.
- `--kit-layer-cover`, `--kit-width-tooltip` and `--kit-height-turnstile`, for an app that wants a loading cover, a tooltip or a Turnstile check placed or sized otherwise.

### Changed

- KitCombobox's chips are drawn as KitTagInput's are, with the classes `kit-chip` and `kit-chip__label`.

## [0.6.0] - 2026-11-19

The name of every token the kit has, for an app's theme check.

### Added

- `KIT_TOKENS` in `@jwill89/shared-components-vue/contrast`: the name of every token the kit has, the colors among them, so an app's test can check its theme sets only names the kit reads.

## [0.5.0] - 2026-11-19

No colors of its own: every color is the app's to set.

### Added

- `COLOR_TOKENS` in `@jwill89/shared-components-vue/contrast`: every color token an app sets.

### Removed

- The default colors. The kit draws no color of its own: an app sets every color token, in each scheme it serves, and where one is unset nothing is drawn with it. The scrim behind a dialog and the shadow under what floats stay neutral black.

## [0.4.0] - 2026-11-19

The kit's color pairs, for an app to measure its own colors with.

### Added

- `@jwill89/shared-components-vue/contrast`, every color pair the kit holds, the washes and hovers its components mix among them, and `pairRatio()`, which measures a pair in the colors an app gives. An app that maps the tokens to its own colors tests each pair in them, with the kit's own weights rather than copies that a release can leave behind.

## [0.3.1] - 2026-11-18

A form dialog that opens on its first field whatever kind it is, and a quiet button that keeps AAA contrast on hover in an alert.

### Fixed

- A form dialog opens on its first field whatever kind it is, a select, a switch or a segmented control among them, where it passed over any but a text box and opened partway down the form. A disabled field is still passed over.
- A quiet button in an alert keeps AAA contrast on hover in the dark scheme, where it fell just short: an alert's wash, and a failed load's, is a shade fainter for it.

## [0.3.0] - 2026-11-18

A slot in the submit button's place, an info tone an app can color, and fixes to the loading state and to empty slots.

### Added

- KitDialog's `submit` slot, which takes the submit button's place, as a Reload does once a save has met a conflict and could only be refused again. While what it holds is switched off, the kit's own submit button shows.
- `--kit-info`, the tone of an informing alert and toast, for an app that marks information in a color of its own. It is the muted text's gray until an app maps it, as before.
- The package carries CHANGELOG.md, so an app can read what a release changed where it installed it.

### Fixed

- KitLoadingState draws its words at the size of the text around them; only its ring is large.
- A box the kit draws around an app's slot (a dialog footer's start, a panel's actions, an alert's buttons, a button's icon) is left out when everything in the slot is switched off with `v-if`, so it leaves no empty gap behind.

## [0.2.0] - 2026-11-18

A page's frame, its alerts and its states, and the choice controls, with a plain button, more room in a dialog's footer, and toasts an app's tests can follow.

### Added

- KitPageHeader, the one page header: the page's one h1, a line on what the page is for (with markup where it needs it), the trail of pages above it, and the page's own actions. Each crumb moves within the app without a reload where the app has Vue Router, and is a plain link where it hasn't; its separators are hidden from screen readers.
- KitPagePanel, the one panel a page's content sits in: a section named by its heading, with a line under the heading, buttons at its end and a footer, and an h3 for a panel inside a panel.
- KitAlert, a condition sat flat in the page where it applies, in four tones: a wash of its tone and an icon whose shape differs by tone, its words in the text color, and buttons that resolve it. One that appears while the page is open is read out at once.
- KitEmptyState, KitErrorState and KitLoadingState, the three things a list can say once its data is asked for: nothing here, with what to do; "Couldn't load …" with the server's own words and Try again; and what is loading, as a status.
- KitSelect, a choice of one from a short list, opened and chosen from by keyboard alone, its model the option's own value.
- KitCombobox, a choice from a list long enough to search: typing narrows it, options sit under their group's heading, and with `multiple` each choice shows as a chip with its own Remove button, or a single choice can be cleared.
- KitSwitch, an on and off switch that says "On" or "Off" in words beside it, in the app's own words where it gives them.
- KitSegmentedControl, a choice of one from a few options all in view, moved through by the arrow keys, that always holds a value; the chosen option is filled and bold.
- KitFormField's `group` form, for a control that is a group of buttons: its caption names the group, as a label can't.
- KitButton's `plain` variant, for a minor action: its words in the text color with no border, and a faint wash and an underline on hover. The dialog's Close, a toast's Dismiss and the combobox's Clear and Remove use it.
- KitDialog's `footer-start` slot, for an action of the form's own at the footer's start, beside Cancel and submit, and its `submit-icon` slot, for an icon on the submit button. The default and `footer-start` slots are handed the form's id, `formId`, for a button that submits the form from outside it.
- `onToast()`, which hears each toast as it is raised, for an app's own log or its tests, and `dismissAllToasts()`, which closes every one, as tests do between cases. The `KitToast` and `KitToastTone` types come with them.

### Changed

- A toast with no icon from the app shows its tone's own shape, not a dot, so color is never the only thing that tells one tone from another.
- The live regions that read toasts out are plain `aria-live` regions, without the status and alert roles, so an open dialog no longer holds an empty alert that an app's test finds before its own.

### Removed

- The package's `prepare` script, so a git install builds nothing: the release's file is the package.

## [0.1.0] - 2026-11-18

The first release: the jobs the apps repeat most, and the pieces the rest build on.

### Added

- Each release carries the built package, which an app installs by its URL, with nothing built or run on install.
- The design tokens (`--kit-*`) and their default theme, in light and dark at AAA contrast, in one stylesheet an app imports once.
- KitButton, in four variants (primary, secondary, danger and quiet), with a leading icon from the app's own icon set, a busy state that shows a spinner and can't be pressed again, a disabled state, and a link form for an action that opens another page. Every variant keeps AAA contrast on hover.
- KitIconButton, a button that shows only an icon, named by a label it can't be made without, which also shows as the browser's tooltip.
- KitSpinner, a turning ring that takes the size and color of the text around it, and that says what is loading as a status when given words.
- KitFormField, the one field wrapper: the label above its control, and the error and hint below it, each read with the control by a screen reader. A required field shows an asterisk and says "(required)" in words. Its slot hands the control its id and what describes it, and a hint may hold markup, such as a link.
- KitTextField, a one-line text box, as text, email, URL, search, phone, password, date or time, with a placeholder that keeps AAA contrast.
- KitTextarea, a text box of several lines with an optional running count against a limit. Text past the limit stays, marked as over, and a screen reader is told as the remainder runs low.
- KitNumberField, a number box with a button either side to step it, which the arrow keys, Page Up and Down, and Home and End step too, held to its least and most. It groups thousands unless told how to write the number, so a year can be written without a comma, and an amount as a percent or a currency.
- KitDialog, the one modal: it holds focus while open, locks the page behind it, closes on Escape and gives focus back to what opened it, with a header and footer that stay in view while a long body scrolls. Given a submit label it is a form, which opens on its first field, submits on Enter, waits while it saves, and never closes on a click outside, where it would lose what was typed.
- KitConfirmDialog, the question before an irreversible action, announced as an alert, with focus starting on Cancel. It stays open while its action runs.
- `confirm()`, which asks through the app's one KitConfirmHost and resolves to the answer, one question at a time. It refuses to ask while no host is mounted, rather than waiting for an answer that can't come.
- Toasts, raised with `useToast()` and shown by the app's one KitToastHost: success, error, warning and info, at the screen's top edge and above any dialog, each for a few seconds and held while hovered or focused. A screen reader hears each one, errors and warnings at once, including while a dialog is open. A press on a toast leaves an open dialog open.

[Unreleased]: https://github.com/jwill89/shared-components-vue/compare/v0.32.0...HEAD
[0.32.0]: https://github.com/jwill89/shared-components-vue/compare/v0.31.0...v0.32.0
[0.31.0]: https://github.com/jwill89/shared-components-vue/compare/v0.30.1...v0.31.0
[0.30.1]: https://github.com/jwill89/shared-components-vue/compare/v0.30.0...v0.30.1
[0.30.0]: https://github.com/jwill89/shared-components-vue/compare/v0.29.2...v0.30.0
[0.29.2]: https://github.com/jwill89/shared-components-vue/compare/v0.29.1...v0.29.2
[0.29.1]: https://github.com/jwill89/shared-components-vue/compare/v0.29.0...v0.29.1
[0.29.0]: https://github.com/jwill89/shared-components-vue/compare/v0.28.1...v0.29.0
[0.28.1]: https://github.com/jwill89/shared-components-vue/compare/v0.28.0...v0.28.1
[0.28.0]: https://github.com/jwill89/shared-components-vue/compare/v0.27.2...v0.28.0
[0.27.2]: https://github.com/jwill89/shared-components-vue/compare/v0.27.1...v0.27.2
[0.27.1]: https://github.com/jwill89/shared-components-vue/compare/v0.27.0...v0.27.1
[0.27.0]: https://github.com/jwill89/shared-components-vue/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/jwill89/shared-components-vue/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/jwill89/shared-components-vue/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/jwill89/shared-components-vue/compare/v0.23.1...v0.24.0
[0.23.1]: https://github.com/jwill89/shared-components-vue/compare/v0.23.0...v0.23.1
[0.23.0]: https://github.com/jwill89/shared-components-vue/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/jwill89/shared-components-vue/compare/v0.21.0...v0.22.0
[0.21.0]: https://github.com/jwill89/shared-components-vue/compare/v0.20.0...v0.21.0
[0.20.0]: https://github.com/jwill89/shared-components-vue/compare/v0.19.1...v0.20.0
[0.19.1]: https://github.com/jwill89/shared-components-vue/compare/v0.19.0...v0.19.1
[0.19.0]: https://github.com/jwill89/shared-components-vue/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/jwill89/shared-components-vue/compare/v0.17.1...v0.18.0
[0.17.1]: https://github.com/jwill89/shared-components-vue/compare/v0.17.0...v0.17.1
[0.17.0]: https://github.com/jwill89/shared-components-vue/compare/v0.16.1...v0.17.0
[0.16.1]: https://github.com/jwill89/shared-components-vue/compare/v0.16.0...v0.16.1
[0.16.0]: https://github.com/jwill89/shared-components-vue/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/jwill89/shared-components-vue/compare/v0.14.1...v0.15.0
[0.14.1]: https://github.com/jwill89/shared-components-vue/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/jwill89/shared-components-vue/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/jwill89/shared-components-vue/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/jwill89/shared-components-vue/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/jwill89/shared-components-vue/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/jwill89/shared-components-vue/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/jwill89/shared-components-vue/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/jwill89/shared-components-vue/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/jwill89/shared-components-vue/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/jwill89/shared-components-vue/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/jwill89/shared-components-vue/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/jwill89/shared-components-vue/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/jwill89/shared-components-vue/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/jwill89/shared-components-vue/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/jwill89/shared-components-vue/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/jwill89/shared-components-vue/releases/tag/v0.1.0
