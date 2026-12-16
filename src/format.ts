/** The language the kit writes in: the page's own, from its `<html lang>`, or the browser's. */
function language(): string | undefined {
  return document.documentElement.lang || undefined
}

/**
 * How the kit writes a count, such as a text box's characters against its limit: grouped by
 * thousands in the page's language (its `<html lang>`), as the browser formats numbers for it.
 */
export function formatCount(count: number): string {
  return new Intl.NumberFormat(language()).format(count)
}

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

/**
 * A file's size in the page's language, in the largest unit that keeps it at one or more, each
 * 1,024 of the one below as a computer counts them: "512 bytes", "12 kB", "3.4 MB". Below ten
 * it keeps one decimal, and above, none.
 */
export function formatBytes(bytes: number): string {
  let value = bytes
  let at = 0
  while (value >= 1024 && at < BYTE_UNITS.length - 1) {
    value /= 1024
    at += 1
  }
  return new Intl.NumberFormat(language(), {
    style: 'unit',
    unit: BYTE_UNITS[at],
    unitDisplay: at === 0 ? 'long' : 'short',
    maximumFractionDigits: at > 0 && value < 10 ? 1 : 0,
  }).format(value)
}

/** Words as a list in the page's language: "PNG, JPEG, and WebP", or "…, or WebP". */
export function formatList(words: readonly string[], type: 'conjunction' | 'disjunction'): string {
  return new Intl.ListFormat(language(), { type }).format(words)
}

// RFC 3339's full-date, a day with no time: `2026-06-13`.
const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * A day in the page's language ("13 Jun 2026", "Jun 13, 2026"), from RFC 3339's text. A
 * full-date (`2026-06-13`) is that day wherever the browser is; a date-time
 * (`2026-06-13T20:00:00Z`) is a moment, written as the day it falls on in the browser's own time
 * zone. Text that isn't a date comes back as it was, and so does a day that isn't on the
 * calendar (`2026-02-30`).
 */
export function formatDay(moment: string): string {
  const at = new Date(moment)
  if (Number.isNaN(at.getTime())) {
    return moment
  }
  // JavaScript reads a full-date as midnight UTC, which in the browser's zone is the day before
  // anywhere west of Greenwich, so it is written in UTC. A day past its month's end (`02-30`)
  // rolls into the next month, and no longer reads back as written.
  if (FULL_DATE.test(moment)) {
    return at.toISOString().startsWith(moment)
      ? new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeZone: 'UTC' }).format(at)
      : moment
  }
  return new Intl.DateTimeFormat(language(), { dateStyle: 'medium' }).format(at)
}
