import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { formatDay } from '../format'

// Every spec reads the clock in UTC (the shared Vitest settings), where a day read as midnight UTC
// is written as itself whatever the code does, so these change the zone. Node takes a new TZ
// at once, for Date and Intl alike.
const settled = process.env.TZ

function inZone(zone: string): void {
  beforeAll(() => {
    process.env.TZ = zone
  })
  afterAll(() => {
    if (settled === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = settled
    }
  })
}

beforeEach(() => {
  document.documentElement.lang = 'en-US'
})
afterEach(() => {
  document.documentElement.lang = ''
})

describe.each(['America/Chicago', 'Pacific/Honolulu', 'UTC', 'Asia/Tokyo', 'Pacific/Kiritimati'])(
  'formatDay in %s',
  (zone) => {
    inZone(zone)

    it('runs in the zone it names', () => {
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone)
    })

    it('writes a day as that day', () => {
      expect(formatDay('2025-01-05')).toBe('Jan 5, 2025')
      expect(formatDay('2025-01-01')).toBe('Jan 1, 2025')
      expect(formatDay('2024-12-31')).toBe('Dec 31, 2024')
      expect(formatDay('2024-02-29')).toBe('Feb 29, 2024')
    })

    it('hands back a day that isn’t on the calendar, and text that isn’t a date', () => {
      expect(formatDay('2025-02-30')).toBe('2025-02-30')
      expect(formatDay('2025-13-01')).toBe('2025-13-01')
      expect(formatDay('soon')).toBe('soon')
      expect(formatDay('')).toBe('')
    })
  },
)

describe('formatDay west of Greenwich', () => {
  inZone('America/Chicago')

  it('writes a moment as the day it falls on in the browser’s zone', () => {
    expect(formatDay('2026-11-07T09:18:09Z')).toBe('Nov 7, 2026')
    // 03:00 in London is still the evening before in Chicago.
    expect(formatDay('2026-11-07T03:00:00Z')).toBe('Nov 6, 2026')
    expect(formatDay('2026-11-07T03:00:00+00:00')).toBe('Nov 6, 2026')
    expect(formatDay('2026-11-06T23:30:00-06:00')).toBe('Nov 6, 2026')
  })

  it('writes a day in the page’s language', () => {
    document.documentElement.lang = 'en-GB'
    expect(formatDay('2025-01-05')).toBe('5 Jan 2025')
    document.documentElement.lang = 'de'
    expect(formatDay('2025-01-05')).toBe('05.01.2025')
  })
})
