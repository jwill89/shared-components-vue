// The package's `/editor` entry: the Markdown editor, apart from the rest of the kit, so a page
// with no editor never carries TipTap. An app loads it on first use:
//
//   const KitMarkdownEditor = defineAsyncComponent(() =>
//     import('@jwill89/shared-components-vue/editor').then((m) => m.KitMarkdownEditor),
//   )
//
// KitDiscordEmbedEditor comes with it, since its words are edited in it. Their styles are in the
// kit's one stylesheet, with every other component's.
export { default as KitDiscordEmbedEditor } from './KitDiscordEmbedEditor.vue'
export { default as KitMarkdownEditor } from './KitMarkdownEditor.vue'
export { DISCORD_EMBED_EDITOR_WORDS, MARKDOWN_EDITOR_WORDS } from './words'
export type { KitDiscordEmbedEditorWords, KitMarkdownEditorWords } from './words'
export type { KitEditorExtension, KitEditorMenuItem, KitEditorTool, KitEditorView } from './tools'
export type { KitEditorDialect, KitEditorProfile } from './writer'
export type { KitDiscordSuggest, KitDiscordSuggestion, KitDiscordSuggestionKind } from './suggest'
export type { KitDiscordLookup, KitDiscordNames, KitDiscordRole } from '../discord/tokens'
export type {
  KitDiscordActionRow,
  KitDiscordButtonEmoji,
  KitDiscordEmbed,
  KitDiscordEmbedField,
  KitDiscordEmbedPart,
  KitDiscordLinkButton,
  KitDiscordPictureChoice,
} from '../discord/embed'
