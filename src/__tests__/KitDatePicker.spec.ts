import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import KitDatePicker from '../components/KitDatePicker.vue'
import { soon } from '../../shared/test/web/wait.js'
import { axeFindings, field, keyHeard, unmountKept } from './helpers'

afterEach(unmountKept)

/** A picker in a `group` field, as a page puts one, in a locale written day/month/year. */
function picker(value: string, props: Record<string, unknown> = {}, fieldProps = {}) {
  return field(
    KitDatePicker,
    value,
    { label: 'Lent on', group: true, ...fieldProps },
    { locale: 'en-GB', ...props },
  )
}

/** A picker of a moment, whose zone the page changes through `props.timeZone`. */
function zoned(value: string, timeZone: string) {
  const props = reactive({ locale: 'en-GB', time: true, timeZone })
  return { ...field(KitDatePicker, value, { label: 'Starts', group: true }, props), props }
}

/** Types each part's digits in turn, from the part at `from`, as a person fills the field. */
async function type(root: Element, texts: string[], from = 0): Promise<void> {
  for (const [at, text] of texts.entries()) {
    const part = root.querySelectorAll('.kit-date-field__part')[from + at]
    for (const key of text) {
      part?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await nextTick()
    }
  }
}

function dayOf(calendar: HTMLElement, text: string): HTMLElement | undefined {
  return [...calendar.querySelectorAll<HTMLElement>('.kit-calendar__day')].find(
    (cell) => cell.textContent.trim() === text && !cell.hasAttribute('data-outside-view'),
  )
}

function parts(root: Element): string[] {
  return [...root.querySelectorAll('.kit-date-field__part')].map((part) => part.textContent.trim())
}

async function openCalendar(root: Element): Promise<HTMLElement> {
  const open = root.querySelector<HTMLButtonElement>('.kit-date-field__open')
  open?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
  open?.click()
  await flushPromises()
  return shownCalendar()
}

async function shownCalendar(): Promise<HTMLElement> {
  return soon(() => {
    const calendar = document.querySelector<HTMLElement>('.kit-calendar')
    if (!calendar) {
      throw new Error('No calendar is open.')
    }
    return calendar
  })
}

describe('KitDatePicker', () => {
  it('shows the date in its parts, named by its field’s caption, with nothing axe finds', async () => {
    const { wrapper } = picker('2026-11-20')
    await nextTick()
    expect(parts(wrapper.element)).toEqual(['20', '11', '2026'])
    const group = wrapper.get('.kit-date-picker')
    expect(group.attributes('role')).toBe('group')
    const caption = document.getElementById(group.attributes('aria-labelledby') ?? '')
    expect(caption?.textContent).toContain('Lent on')
    expect(wrapper.find('button[aria-label="Choose a date"]').exists()).toBe(true)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('opens a month’s calendar beside it, and a day picked becomes the date', async () => {
    const { wrapper, state } = picker('2026-11-20')
    await nextTick()
    const calendar = await openCalendar(wrapper.element)
    expect(calendar.querySelector('.kit-calendar__heading')?.textContent).toContain('November 2026')
    expect(calendar.querySelector('[data-selected]')?.textContent.trim()).toBe('20')
    expect(calendar.closest('.kit-form-field')).not.toBeNull()
    expect(await axeFindings(document.body)).toEqual([])

    dayOf(calendar, '24')?.click()
    await flushPromises()
    expect(state.value).toBe('2026-11-24')
  })

  it('names its calendar to a screen reader, before the month it shows', async () => {
    const { wrapper } = picker('2026-11-20')
    await nextTick()
    const calendar = await openCalendar(wrapper.element)
    expect(
      calendar.querySelector('[aria-label$=", November 2026"]')?.getAttribute('aria-label'),
    ).toBe('Calendar, November 2026')
    expect(calendar.querySelector('[role="heading"]')?.textContent).toBe('Calendar, November 2026')
    unmountKept()

    const named = picker('2026-11-20', { calendarLabel: 'Due back' })
    await nextTick()
    const due = await openCalendar(named.wrapper.element)
    expect(due.querySelector('[aria-label$=", November 2026"]')?.getAttribute('aria-label')).toBe(
      'Due back, November 2026',
    )
  })

  it('holds its calendar to its first and last dates', async () => {
    const { wrapper } = picker('2026-11-20', { min: '2026-11-10', max: '2026-11-25' })
    await nextTick()
    const calendar = await openCalendar(wrapper.element)
    expect(dayOf(calendar, '5')?.hasAttribute('data-disabled')).toBe(true)
    expect(dayOf(calendar, '15')?.hasAttribute('data-disabled')).toBe(false)
    expect(dayOf(calendar, '28')?.hasAttribute('data-disabled')).toBe(true)
  })

  it('marks a date outside its first and last as invalid, to a screen reader too', async () => {
    const { wrapper } = picker('2026-11-05', { min: '2026-11-10' })
    await nextTick()
    expect(wrapper.get('.kit-date-picker').attributes('data-invalid')).toBe('')
    expect(
      wrapper
        .findAll('.kit-date-field__part')
        .every((part) => part.attributes('aria-invalid') === 'true'),
    ).toBe(true)

    const { wrapper: within } = picker('2026-11-12', { min: '2026-11-10' })
    await nextTick()
    expect(within.findAll('.kit-date-field__part[aria-invalid]')).toHaveLength(0)
  })

  it('reads a date it can’t parse as none, rather than failing', async () => {
    const { wrapper } = picker('2026-13-45')
    await nextTick()
    expect(
      wrapper
        .findAll('.kit-date-field__part')
        .every((part) => part.attributes('data-placeholder') !== undefined),
    ).toBe(true)
  })

  it('is empty with no date, and marked in each part when its field is in error', async () => {
    const { wrapper } = picker('', {}, { error: 'Say when it was lent.' })
    await nextTick()
    const group = wrapper.get('.kit-date-picker')
    expect(group.classes()).toContain('is-invalid')
    expect(
      wrapper
        .findAll('.kit-date-field__part')
        .every((part) => part.attributes('aria-invalid') === 'true'),
    ).toBe(true)
    const described = document.getElementById(group.attributes('aria-describedby') ?? '')
    expect(described?.textContent).toContain('Say when it was lent.')
  })

  it('takes a time with `time`, showing a moment in its zone and naming the zone', async () => {
    const { wrapper, state } = picker('2026-06-13T20:00:00.000Z', {
      time: true,
      timeZone: 'Europe/London',
    })
    await nextTick()
    expect(parts(wrapper.element)).toEqual(['13', '06', '2026', '21', '00'])
    const group = wrapper.get('.kit-date-picker')
    const zone = wrapper.get('.kit-date-field__zone')
    expect(zone.text()).toBe('BST')
    expect(group.attributes('aria-describedby')).toBe(zone.attributes('id'))
    expect(await axeFindings(wrapper)).toEqual([])

    const hour = wrapper.findAll('.kit-date-field__part')[3]
    hour?.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await nextTick()
    expect(state.value).toBe('2026-06-13T21:00:00Z')
  })

  it('writes nothing once a part is cleared', async () => {
    const { wrapper, state } = picker('2026-11-20')
    await nextTick()
    const day = wrapper.findAll('.kit-date-field__part')[0]?.element
    for (const press of ['Backspace', 'Backspace']) {
      day?.dispatchEvent(new KeyboardEvent('keydown', { key: press, bubbles: true }))
    }
    await nextTick()
    expect(state.value).toBe('')
  })

  it('shows a moment in the browser’s own zone where the page names none', async () => {
    const { wrapper } = picker('2026-06-13T20:00:00Z', { time: true })
    await nextTick()
    const hour = new Date('2026-06-13T20:00:00Z').getHours()
    expect(parts(wrapper.element)[3]).toBe(String(hour).padStart(2, '0'))
    expect(wrapper.get('.kit-date-field__zone').text()).not.toBe('')
  })

  it('reads a moment without an offset as none, and starts its parts in its zone', async () => {
    const { wrapper, state } = picker('2026-06-13T20:00', { time: true, timeZone: 'Asia/Tokyo' })
    await nextTick()
    const all = wrapper.findAll('.kit-date-field__part')
    expect(all.every((part) => part.attributes('data-placeholder') !== undefined)).toBe(true)
    for (const part of all) {
      part.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
      await nextTick()
    }
    // Every part filled from midnight in Tokyo, nine hours ahead of UTC, makes a moment there.
    expect(String(state.value)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/)
  })

  it('reads what is typed in an empty field in the zone the page has since changed to', async () => {
    const { wrapper, state, props } = zoned('', 'America/Chicago')
    await nextTick()
    props.timeZone = 'Asia/Tokyo'
    await nextTick()
    await type(wrapper.element, ['20', '03', '2027', '19', '00'])
    expect(parts(wrapper.element)).toEqual(['20', '03', '2027', '19', '00'])
    expect(state.value).toBe('2027-03-20T10:00:00Z')
  })

  it('keeps the parts typed before the zone changed, read in the new one with the rest', async () => {
    const { wrapper, state, props } = zoned('', 'America/Chicago')
    await nextTick()
    await type(wrapper.element, ['20', '03', '2027'])
    const focused = document.activeElement
    expect(focused?.classList).toContain('kit-date-field__part')
    props.timeZone = 'Asia/Tokyo'
    await nextTick()
    expect(document.activeElement).toBe(focused)
    expect(parts(wrapper.element).slice(0, 3)).toEqual(['20', '03', '2027'])
    expect(state.value).toBe('')
    await type(wrapper.element, ['19', '00'], 3)
    expect(state.value).toBe('2027-03-20T10:00:00Z')
  })

  it('keeps a moment as its zone changes, and reads what is typed over it in the new one', async () => {
    const { wrapper, state, props } = zoned('2027-03-20T10:00:00Z', 'America/Chicago')
    await nextTick()
    expect(parts(wrapper.element)).toEqual(['20', '03', '2027', '05', '00'])
    props.timeZone = 'Asia/Tokyo'
    await nextTick()
    expect(state.value).toBe('2027-03-20T10:00:00Z')
    expect(parts(wrapper.element)).toEqual(['20', '03', '2027', '19', '00'])
    await type(wrapper.element, ['21'], 3)
    expect(state.value).toBe('2027-03-20T12:00:00Z')

    state.value = ''
    await nextTick()
    props.timeZone = 'America/Chicago'
    await nextTick()
    await type(wrapper.element, ['20', '03', '2027', '19', '00'])
    expect(state.value).toBe('2027-03-21T00:00:00Z')
  })

  it('moves an open calendar to a changed zone, and through its months after', async () => {
    // Saturday afternoon in Chicago, and already five on Sunday morning in Tokyo.
    const { wrapper, state, props } = zoned('2027-03-20T20:00:00Z', 'America/Chicago')
    await nextTick()
    await openCalendar(wrapper.element)
    props.timeZone = 'Asia/Tokyo'
    await flushPromises()
    const calendar = await shownCalendar()
    expect(calendar.querySelector('[data-selected]')?.textContent.trim()).toBe('21')
    dayOf(calendar, '24')?.click()
    await flushPromises()
    expect(state.value).toBe('2027-03-23T20:00:00Z')

    calendar.querySelector<HTMLElement>('[aria-label="Next month"]')?.click()
    await flushPromises()
    expect(calendar.querySelector('.kit-calendar__heading')?.textContent).toContain('April 2027')
    dayOf(calendar, '2')?.click()
    await flushPromises()
    expect(state.value).toBe('2027-04-01T20:00:00Z')
  })

  it('picks a day in the changed zone from a calendar an empty field had open', async () => {
    const { wrapper, state, props } = zoned('', 'America/Chicago')
    await nextTick()
    await openCalendar(wrapper.element)
    props.timeZone = 'Asia/Tokyo'
    await flushPromises()
    dayOf(await shownCalendar(), '15')?.click()
    await flushPromises()
    // Midnight in Tokyo is three in the afternoon in UTC, the day before.
    expect(state.value).toMatch(/-14T15:00:00Z$/)
  })

  it('opens a moment’s calendar on its month, and a day picked keeps its time', async () => {
    const { wrapper, state } = zoned('2027-03-20T10:00:00Z', 'Asia/Tokyo')
    await nextTick()
    const calendar = await openCalendar(wrapper.element)
    expect(calendar.querySelector('.kit-calendar__heading')?.textContent).toContain('March 2027')
    dayOf(calendar, '24')?.click()
    await flushPromises()
    expect(state.value).toBe('2027-03-24T10:00:00Z')
  })

  it('keeps a day its month doesn’t have as typed, for the month typed next', async () => {
    const { wrapper, state } = picker('2026-11-20')
    await nextTick()
    await type(wrapper.element, ['31'])
    expect(parts(wrapper.element)).toEqual(['31', '11', '2026'])
    // There is no 31 November, so there is no date yet.
    expect(state.value).toBe('')
    await type(wrapper.element, ['12'], 1)
    expect(state.value).toBe('2026-12-31')
  })

  it('takes the month’s last day for one it doesn’t have, once focus leaves', async () => {
    const { wrapper, state } = picker('2026-10-31')
    await nextTick()
    await type(wrapper.element, ['11'], 1)
    expect(state.value).toBe('')
    wrapper
      .findAll('.kit-date-field__part')[1]
      ?.element.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await nextTick()
    expect(state.value).toBe('2026-11-30')
    expect(parts(wrapper.element)).toEqual(['30', '11', '2026'])
  })

  it('lets Escape in a part through uncancelled, so a dialog around it closes', async () => {
    const { wrapper } = picker('2026-11-20')
    await nextTick()
    const part = wrapper.get('.kit-date-field__part').element
    expect(keyHeard(part, 'Escape')).toEqual([{ key: 'Escape', cancelled: false }])
    // Every other key is still the part's own, as an arrow that moves it.
    expect(keyHeard(part, 'ArrowUp')).toEqual([{ key: 'ArrowUp', cancelled: true }])
  })
})
