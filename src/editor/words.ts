// The words the editor entry's components write, each of which an app may change through the
// component's `words`, so a page in another spelling or language reads as one. A word with a
// number or a name in it (a field's place, the embed's name, a count) is a function of it, given
// the number already written out where the component writes it so.
import type { KitDiscordTimeStyle } from '../discord/tokens'

/** Every word KitMarkdownEditor writes. */
export interface KitMarkdownEditorWords {
  /** Each of the kit's tools, which names its button. */
  bold: string
  italic: string
  underline: string
  strike: string
  code: string
  spoiler: string
  heading: (level: number) => string
  subtext: string
  blockquote: string
  bulletList: string
  orderedList: string
  codeBlock: string
  horizontalRule: string
  link: string
  time: string
  /** The text's name where nothing else names it. */
  text: string
  /** The toggle that shows the text as its Markdown, which names its button. */
  markdown: string
  /** The Markdown's name where nothing else names it. */
  markdownText: string
  /** The link popover's. */
  linkAddress: string
  linkApply: string
  linkRemove: string
  /** Why an address was refused: in the Discord dialect, and in CommonMark, which takes email. */
  linkWebOnly: string
  linkWebOrEmail: string
  /** The Time popover's. */
  timeMoment: string
  timeMomentHint: string
  timeStyle: string
  /** Each of Discord's ways to show a time, by its letter. */
  timeStyles: Readonly<Record<KitDiscordTimeStyle, string>>
  timeInsert: string
  timeMissing: string
  /** The Time popover's calendar button, and its calendar's months back and forward. */
  openCalendar: string
  previousMonth: string
  nextMonth: string
  /** The suggestions' list, and what a screen reader hears as it opens. */
  suggestions: string
  suggestionsFound: (count: string, size: number) => string
  /** The count under the text: "120 / 2,000", and "(20 over)" after it once over. */
  count: (used: string, most: string) => string
  countOver: (over: string) => string
  /** Said to a screen reader as the text nears its limit, and once it is past it. */
  charactersLeft: (left: string) => string
  charactersOver: (over: string) => string
}

/** KitMarkdownEditor's own words, for an app to change some and keep the rest. */
export const MARKDOWN_EDITOR_WORDS: Readonly<KitMarkdownEditorWords> = {
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  strike: 'Strikethrough',
  code: 'Code',
  spoiler: 'Spoiler',
  heading: (level) => `Heading ${String(level)}`,
  subtext: 'Subtext',
  blockquote: 'Quote',
  bulletList: 'Bulleted list',
  orderedList: 'Numbered list',
  codeBlock: 'Code block',
  horizontalRule: 'Divider',
  link: 'Link',
  time: 'Time',
  text: 'Formatted text',
  markdown: 'Markdown',
  markdownText: 'Markdown text',
  linkAddress: 'Link address',
  linkApply: 'Apply',
  linkRemove: 'Remove the link',
  linkWebOnly: 'Use a web address, starting https://.',
  linkWebOrEmail: 'Use a web address, starting https://, or an email address, starting mailto:.',
  timeMoment: 'Date and time',
  timeMomentHint: 'In your own time zone; each reader sees it in theirs.',
  timeStyle: 'Shown as',
  timeStyles: {
    f: 'Date and time',
    F: 'Day, date and time',
    d: 'Short date',
    D: 'Long date',
    t: 'Short time',
    T: 'Long time',
    R: 'Relative',
  },
  timeInsert: 'Insert the time',
  timeMissing: 'Choose a date and a time.',
  openCalendar: 'Choose a date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  suggestions: 'Suggestions',
  suggestionsFound: (count, size) =>
    `${count} suggestion${size === 1 ? '' : 's'}; up and down to choose`,
  count: (used, most) => `${used} / ${most}`,
  countOver: (over) => `(${over} over)`,
  charactersLeft: (left) => `${left} characters left`,
  charactersOver: (over) => `${over} characters over the limit`,
}

/** Every word KitDiscordEmbedEditor writes. */
export interface KitDiscordEmbedEditorWords {
  title: string
  titleLink: string
  titleLinkHint: string
  description: string
  descriptionHint: string
  author: string
  authorHint: string
  authorLink: string
  authorLinkHint: string
  authorPicture: string
  color: string
  colorHint: string
  /** What the color's swatches are called. */
  colors: string
  clearColor: (embed: string) => string
  /** A picture's choice of none. */
  noPicture: string
  image: string
  imageHint: string
  thumbnail: string
  thumbnailHint: string
  fields: string
  fieldName: (place: number) => string
  fieldValue: (place: number) => string
  fieldInline: (place: number) => string
  /** The words beside a field's switch, on and off. */
  on: string
  off: string
  removeField: (place: number) => string
  /** Read after a field's Remove by a screen reader alone: "of Embed 1". */
  removeFieldOf: (embed: string) => string
  addField: string
  /** Read after Add a field by a screen reader alone: "to Embed 1". */
  addFieldTo: (embed: string) => string
  fieldsFull: (most: number) => string
  footer: string
  footerHint: string
  footerPicture: string
  time: string
  timeHint: string
  clearTime: (embed: string) => string
  /** The footer time's calendar button, and its calendar's months back and forward. */
  openCalendar: string
  previousMonth: string
  nextMonth: string
  buttons: string
  buttonsAbout: string
  buttonLabel: (place: number) => string
  buttonUrl: (place: number) => string
  buttonEmoji: (place: number) => string
  emojiHint: string
  removeButton: (place: number) => string
  addButton: string
  buttonsFull: (most: number) => string
  /** The whole embed's count, each number already written out: "120 / 6,000 characters in Embed 1". */
  count: (used: string, most: string, embed: string) => string
  /** After the count, while the embed is over Discord's limit: "(20 over)". */
  countOver: (over: string) => string
  /** Said to a screen reader as the embed nears its limit, and once it is past it. */
  charactersLeft: (left: string, embed: string) => string
  charactersOver: (over: string, embed: string) => string
}

/** KitDiscordEmbedEditor's own words, for an app to change some and keep the rest. */
export const DISCORD_EMBED_EDITOR_WORDS: Readonly<KitDiscordEmbedEditorWords> = {
  title: 'Title',
  titleLink: 'Title’s link',
  titleLinkHint: 'Where the title leads, starting https://. Leave it empty for nowhere.',
  description: 'Words',
  descriptionHint: 'Discord’s formatting works here. A mention in an embed pings nobody.',
  author: 'Author',
  authorHint: 'The small line above the title.',
  authorLink: 'Author’s link',
  authorLinkHint: 'Where the author leads, starting https://.',
  authorPicture: 'Author’s picture',
  color: 'Color',
  colorHint: 'The bar down the embed’s side.',
  colors: 'Discord’s colors',
  clearColor: (embed) => `Clear the color of ${embed}`,
  noPicture: 'None',
  image: 'Picture, large',
  imageHint: 'Shown across the embed.',
  thumbnail: 'Picture, small',
  thumbnailHint: 'Shown in the embed’s corner.',
  fields: 'Fields',
  fieldName: (place) => `Field ${String(place)}’s name`,
  fieldValue: (place) => `Field ${String(place)}’s words`,
  fieldInline: (place) => `Field ${String(place)} beside its neighbors`,
  on: 'On',
  off: 'Off',
  removeField: (place) => `Remove field ${String(place)}`,
  removeFieldOf: (embed) => `of ${embed}`,
  addField: 'Add a field',
  addFieldTo: (embed) => `to ${embed}`,
  fieldsFull: (most) => `An embed holds at most ${String(most)} fields.`,
  footer: 'Footer',
  footerHint: 'The small line under everything.',
  footerPicture: 'Footer’s picture',
  time: 'Time in the footer',
  timeHint: 'Typed in your own time zone; each reader sees it on their own clock.',
  clearTime: (embed) => `Clear the time of ${embed}`,
  openCalendar: 'Choose a date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  buttons: 'Buttons',
  buttonsAbout: 'Links under the message, each opening where it leads.',
  buttonLabel: (place) => `Button ${String(place)}’s words`,
  buttonUrl: (place) => `Button ${String(place)}’s link`,
  buttonEmoji: (place) => `Button ${String(place)}’s emoji`,
  emojiHint: 'An emoji, or one of the server’s own as <:name:id>.',
  removeButton: (place) => `Remove button ${String(place)}`,
  addButton: 'Add a button',
  buttonsFull: (most) => `A message holds at most ${String(most)} buttons here.`,
  count: (used, most, embed) => `${used} / ${most} characters in ${embed}`,
  countOver: (over) => `(${over} over)`,
  charactersLeft: (left, embed) => `${left} characters left in ${embed}`,
  charactersOver: (over, embed) => `${over} characters over Discord’s limit for ${embed}`,
}
