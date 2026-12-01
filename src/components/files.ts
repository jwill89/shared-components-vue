// The words KitFileField writes, each of which an app may change through its `words`, so a field
// that takes pictures says so, and a page in another language reads as one. A word with a name, a
// size or a count in it is a function of it, given already written out.

/** What a file field takes, already written out, each empty where it has no such limit. */
export interface KitFileLimits {
  /** The kinds it takes: "PNG, JPEG, or WebP". */
  kinds: string
  /** The most a file may be: "10 MB". */
  size: string
  /** The most files it holds, where it holds several: "8". */
  most: string
  multiple: boolean
}

/** Every word KitFileField writes. */
export interface KitFileFieldWords {
  /** The button's words, in a field of one and of several, and with `drop`. */
  chooseOne: string
  chooseMany: string
  dropOne: string
  dropMany: string
  /** The line under the button saying what it takes; nothing where it takes anything. */
  limits: (limits: KitFileLimits) => string
  /** Why a file was refused. */
  wrongKind: (name: string, kinds: string) => string
  tooLarge: (name: string, size: string, most: string) => string
  leftOut: (room: string, left: string, count: number) => string
  /** What a screen reader hears as files come and go. */
  added: (names: string) => string
  removed: (name: string) => string
  /** The words of each file's Remove, which a screen reader hears with the file's name. */
  remove: string
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** KitFileField's own words, for an app to change some and keep the rest. */
export const FILE_FIELD_WORDS: Readonly<KitFileFieldWords> = {
  chooseOne: 'Choose a file',
  chooseMany: 'Choose files',
  dropOne: 'Choose a file, or drop it here',
  dropMany: 'Choose files, or drop them here',
  limits: ({ kinds, size, most, multiple }) => {
    const parts = [kinds, size ? `up to ${size}${multiple ? ' each' : ''}` : ''].filter(Boolean)
    const sentences = parts.length ? [capitalized(parts.join(', '))] : []
    if (most) {
      sentences.push(`Up to ${most} files`)
    }
    return sentences.map((sentence) => `${sentence}.`).join(' ')
  },
  wrongKind: (name, kinds) => `${name} isn’t a ${kinds} file.`,
  tooLarge: (name, size, most) => `${name} is ${size}; the most a file can be is ${most}.`,
  leftOut: (room, left, count) =>
    `Only ${room} files fit, so ${left} ${count === 1 ? 'was' : 'were'} left out.`,
  added: (names) => `${names} added.`,
  removed: (name) => `${name} removed.`,
  remove: 'Remove',
}
